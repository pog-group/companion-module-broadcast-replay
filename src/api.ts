/**
 * The connection to Broadcast Replay: commands over HTTP, state pushed over
 * a WebSocket (see docs/API.md in the app repository).
 */

export type Channel = 'A' | 'B'

/** Channel A or B (docs/API.md, State › Channel). */
export interface ChannelState {
	timecode: string
	camera: number
	live: boolean
	playing: boolean
	speed: number
	inOut: { in: number | null; out: number | null; inTimecode: string | null; outTimecode: string | null }
	clip: {
		id: string
		name: string
		playlist: string
		index: number
		count: number
		/** null: an imported clip, of no camera (app 0.14.0). */
		camera: number | null
		/** Whose sound it plays with; null: its own (app 0.14.0). */
		audioCamera?: number | null
		/** Names of its tags (app 0.14.0). */
		tags?: string[]
		inTimecode: string
		outTimecode: string
		durationMs: number
	} | null
	/** The clip a tag goes to: the one just made until another is selected, then the selected one (app 0.14.0). */
	tagClip?: { id: string; name: string; tags: string[] } | null
	targetPlaylist: string | null
	/** While a playlist is on the channel. */
	playlist: {
		mode: 'playlist' | 'hold'
		clip: number
		clips: number
		speed: number
		paused: boolean
		clipRemainingMs: number | null
		playlistRemainingMs: number | null
	} | null
	endAction: 'loop' | 'hold' | 'exit'
	/** null: an imported clip is on air. */
	tally: number | null
}

export interface ReplayState {
	/** What the operator controls: both as one, or one. */
	mode: 'AB' | Channel
	selected: Channel
	a: ChannelState
	b: ChannelState
	recording: boolean
	outputs: { id: number; state: 'connecting' | 'live' | 'error'; error: string | null; source: Channel }[]
	outputSources: Channel[]
	/** The project's clip tags, in the order of the numbers (app 0.14.0). */
	tags?: { name: string; color: string }[]
}

/** A channel's state: `A`, `B`, or the controlled one (anything else). */
export function channelOf(s: ReplayState, channel?: unknown): ChannelState {
	return (channel === 'A' || channel === 'B' ? channel : s.selected) === 'B' ? s.b : s.a
}

/** Upper and lower case are the same tag. */
export const sameTag = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The name of the tag chosen by an action or a feedback: by its number in the project's list, or as typed. */
export const tagName = (s: ReplayState | undefined, by: unknown, number: unknown, name: unknown): string =>
	by === 'name' ? (typeof name === 'string' ? name.trim() : '') : (s?.tags?.[Number(number) - 1]?.name ?? '')

/** Before 0.13.0 the app had no channels. */
const hasChannels = (s: unknown): s is ReplayState =>
	typeof s === 'object' && s !== null && 'a' in s && 'b' in s && 'selected' in s

export const OTHER_APP =
	'This module needs Broadcast Replay 0.13.0 or newer: use the version of the module that has the number of your app'

/** `version`: the app is not one this module is for. */
export type LinkStatus = 'connecting' | 'ok' | 'auth' | 'down' | 'version'

export interface ClientOptions {
	host: string
	port: number
	token: string
	onState: (state: ReplayState) => void
	onStatus: (status: LinkStatus, message?: string) => void
	log: (level: 'debug' | 'info' | 'warn' | 'error', message: string) => void
}

export interface CommandResult {
	ok: boolean
	error?: string
	result?: unknown
}

const KEEPALIVE_MS = 4000
/** No message at all (every keep-alive is answered) for this long = the link is dead. */
const SILENCE_MS = 12000
const BACKOFF_MS = [1000, 2000, 4000, 8000, 10000]

export class ReplayClient {
	#opts: ClientOptions
	#stopped = false
	#ws: WebSocket | undefined
	#timer: NodeJS.Timeout | undefined
	#keepalive: NodeJS.Timeout | undefined
	#lastMessage = 0
	#attempt = 0
	/** The session code from the app's `hello`: sent with every command. */
	#code: string | undefined
	#nextId = 1
	#pending = new Map<number, (r: CommandResult) => void>()

	constructor(opts: ClientOptions) {
		this.#opts = opts
	}

	get #base(): string {
		return `${this.#opts.host}:${this.#opts.port}`
	}

	start(): void {
		this.#stopped = false
		void this.#connect()
	}

	stop(): void {
		this.#stopped = true
		clearTimeout(this.#timer)
		this.#closeSocket()
	}

	/**
	 * Run a command; never throws. Over the WebSocket with the session code
	 * when it is up (the app then checks only that code), else over HTTP.
	 * A command with an `id` of its own (quickClip) always goes over HTTP: in
	 * a WebSocket message `id` is the message's number.
	 */
	async command(command: string, params: Record<string, unknown> = {}): Promise<CommandResult> {
		const ws = this.#ws
		if (ws && ws.readyState === WebSocket.OPEN && this.#code && !('id' in params)) {
			const id = this.#nextId++
			return new Promise<CommandResult>((resolve) => {
				const timer = setTimeout(() => {
					this.#pending.delete(id)
					resolve({ ok: false, error: 'No answer from Broadcast Replay' })
				}, 4000)
				this.#pending.set(id, (r) => {
					clearTimeout(timer)
					resolve(r)
				})
				try {
					ws.send(JSON.stringify({ ...params, command, id, code: this.#code }))
				} catch (e) {
					this.#pending.delete(id)
					clearTimeout(timer)
					resolve({ ok: false, error: e instanceof Error ? e.message : String(e) })
				}
			})
		}
		return this.#httpCommand(command, params)
	}

	async #httpCommand(command: string, params: Record<string, unknown>): Promise<CommandResult> {
		try {
			const res = await fetch(`http://${this.#base}/api/v1/command`, {
				method: 'POST',
				headers: { Authorization: `Bearer ${this.#opts.token}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({ command, ...params }),
				signal: AbortSignal.timeout(4000),
			})
			const body = (await res.json().catch(() => ({}))) as CommandResult
			if (res.status === 401) this.#opts.onStatus('auth', 'The token is wrong')
			return res.ok ? body : { ok: false, error: body.error ?? `HTTP ${res.status}` }
		} catch (e) {
			return { ok: false, error: e instanceof Error ? e.message : String(e) }
		}
	}

	#closeSocket(): void {
		clearInterval(this.#keepalive)
		this.#code = undefined
		for (const done of this.#pending.values()) done({ ok: false, error: 'Connection closed' })
		this.#pending.clear()
		const ws = this.#ws
		this.#ws = undefined
		if (ws) {
			ws.onopen = ws.onclose = ws.onerror = ws.onmessage = null
			try {
				ws.close()
			} catch {
				// already closed
			}
		}
	}

	#retry(): void {
		if (this.#stopped) return
		this.#closeSocket()
		const wait = BACKOFF_MS[Math.min(this.#attempt, BACKOFF_MS.length - 1)]
		this.#attempt++
		clearTimeout(this.#timer)
		this.#timer = setTimeout(() => void this.#connect(), wait)
	}

	async #connect(): Promise<void> {
		if (this.#stopped) return
		this.#opts.onStatus('connecting')
		// A plain request first: it tells a wrong token from an unreachable computer.
		try {
			const res = await fetch(`http://${this.#base}/api/v1/state`, {
				headers: { Authorization: `Bearer ${this.#opts.token}` },
				signal: AbortSignal.timeout(4000),
			})
			if (this.#stopped) return
			if (res.status === 401) {
				this.#opts.onStatus('auth', 'The token is wrong')
				this.#attempt = BACKOFF_MS.length
				return this.#retry()
			}
			if (!res.ok) throw new Error(`HTTP ${res.status}`)
			if (!hasChannels(await res.json())) {
				if (this.#stopped) return
				this.#opts.onStatus('version', OTHER_APP)
				this.#attempt = BACKOFF_MS.length
				return this.#retry()
			}
			if (this.#stopped) return
		} catch (e) {
			if (this.#stopped) return
			this.#opts.onStatus('down', e instanceof Error ? e.message : String(e))
			return this.#retry()
		}

		// Node's WebSocket (undici) accepts headers: the token stays out of the URL and the logs.
		const ws = new (WebSocket as unknown as new (url: string, init: { headers: Record<string, string> }) => WebSocket)(
			`ws://${this.#base}/api/v1/ws`,
			{ headers: { Authorization: `Bearer ${this.#opts.token}` } },
		)
		this.#ws = ws
		this.#lastMessage = Date.now()
		ws.onopen = () => {
			this.#attempt = 0
			this.#lastMessage = Date.now()
			this.#opts.onStatus('ok')
			clearInterval(this.#keepalive)
			this.#keepalive = setInterval(() => {
				if (Date.now() - this.#lastMessage > SILENCE_MS) {
					this.#opts.log('warn', 'No answer from Broadcast Replay, reconnecting')
					this.#opts.onStatus('down', 'No answer')
					return this.#retry()
				}
				// The server answers every message: this is the heartbeat.
				try {
					ws.send('{"type":"ping"}')
				} catch {
					this.#retry()
				}
			}, KEEPALIVE_MS)
		}
		ws.onmessage = (ev) => {
			this.#lastMessage = Date.now()
			try {
				const msg = JSON.parse(String(ev.data)) as { type?: string; code?: string; id?: number; status?: number }
				if (msg.type === 'state') {
					if (hasChannels(msg)) this.#opts.onState(msg)
				} else if (msg.type === 'hello') this.#code = msg.code
				else if (msg.type === 'reply' && typeof msg.id === 'number') {
					const done = this.#pending.get(msg.id)
					this.#pending.delete(msg.id)
					done?.(msg as unknown as CommandResult)
					// The app ended the session (new token…): connect again.
					if (msg.status === 401) this.#retry()
				}
			} catch {
				// not ours
			}
		}
		ws.onclose = () => {
			if (this.#ws !== ws) return
			this.#opts.onStatus('down', 'Connection closed')
			this.#retry()
		}
		ws.onerror = () => {
			// onclose follows
		}
	}
}
