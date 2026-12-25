import type { ChannelState, ReplayState } from './api.js'
import { channelOf } from './api.js'
import type ModuleInstance from './main.js'

/** Of a channel: `<name>` for the controlled one, `a_<name>` and `b_<name>` for A and B. */
const CHANNEL_VARIABLES = {
	timecode: 'Rewind timecode',
	camera: 'camera of Rewind (1-10)',
	rewind_state: 'Rewind: live, playing or paused',
	speed: 'speed in percent (the playlist while one plays, else Rewind)',
	in_timecode: 'pending IN timecode',
	out_timecode: 'pending OUT timecode',
	clip_name: 'selected clip: name',
	clip_index: 'selected clip: number in its playlist',
	clip_count: 'number of clips in its playlist',
	clip_camera: 'selected clip: camera (empty: an imported clip)',
	clip_audio_camera: 'selected clip: camera its sound comes from (empty: its own)',
	clip_tags: 'selected clip: tags, separated by commas',
	clip_in: 'selected clip: IN timecode',
	clip_out: 'selected clip: OUT timecode',
	clip_duration: 'selected clip: duration in seconds',
	target_playlist: 'selected playlist (Play starts it, new clips go to it)',
	output_mode: 'mirror (a camera), playlist or hold',
	end_action: 'after the last clip, LOOP, HOLD or EXIT',
	output_clip: 'playlist: clip on air',
	output_clips: 'playlist: clips in the queue',
	output_speed: 'playlist: speed in percent',
	output_clip_remaining: 'playlist: seconds left of the clip',
	tally: 'camera on air (the clip’s during a playlist; empty: an imported clip)',
}

type ChannelVariable = keyof typeof CHANNEL_VARIABLES
type OutputNumber = 1 | 2 | 3 | 4
type TagNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export type VariablesSchema = Record<
	| ChannelVariable
	| `${'a' | 'b'}_${ChannelVariable}`
	| 'mode'
	| 'recording'
	| `output_${OutputNumber}_state`
	| `output_${OutputNumber}_source`
	| `tag_${TagNumber}`,
	string
>

const NAMES = Object.keys(CHANNEL_VARIABLES) as ChannelVariable[]
const OUTPUTS: OutputNumber[] = [1, 2, 3, 4]
const TAGS: TagNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	self.setVariableDefinitions(definitions())
}

function definitions(): Record<keyof VariablesSchema, { name: string }> {
	const defs = {
		mode: { name: 'What is controlled: A|B, A or B' },
		recording: { name: 'REC: on or off' },
	} as Record<keyof VariablesSchema, { name: string }>
	for (const k of NAMES) {
		defs[k] = { name: `Controlled channel: ${CHANNEL_VARIABLES[k]}` }
		defs[`a_${k}`] = { name: `A: ${CHANNEL_VARIABLES[k]}` }
		defs[`b_${k}`] = { name: `B: ${CHANNEL_VARIABLES[k]}` }
	}
	for (const n of OUTPUTS) {
		defs[`output_${n}_state`] = { name: `Output ${n}: off, connecting, live or error` }
		defs[`output_${n}_source`] = { name: `Output ${n}: the channel it sends, A or B` }
	}
	for (const n of TAGS) defs[`tag_${n}`] = { name: `Name of the project’s clip tag ${n}` }
	return defs
}

const seconds = (ms: number | null | undefined): string => (ms == null ? '' : (Math.max(0, ms) / 1000).toFixed(1))
const text = (n: number | null | undefined): string => (n == null ? '' : String(n))
const percent = (speed: number): string => String(Math.round(speed * 100))

function channelValues(c: ChannelState): Record<ChannelVariable, string> {
	const p = c.playlist
	const onAir = p?.mode === 'playlist' ? p : null
	return {
		timecode: c.timecode,
		camera: String(c.camera),
		rewind_state: c.live ? 'live' : c.playing ? 'playing' : 'paused',
		speed: percent(onAir ? onAir.speed : c.speed),
		in_timecode: c.inOut.inTimecode ?? '',
		out_timecode: c.inOut.outTimecode ?? '',
		clip_name: c.clip?.name ?? '',
		clip_index: c.clip ? String(c.clip.index) : '',
		clip_count: c.clip ? String(c.clip.count) : '',
		clip_camera: text(c.clip?.camera),
		clip_audio_camera: text(c.clip?.audioCamera),
		clip_tags: c.clip?.tags?.join(', ') ?? '',
		clip_in: c.clip?.inTimecode ?? '',
		clip_out: c.clip?.outTimecode ?? '',
		clip_duration: c.clip ? seconds(c.clip.durationMs) : '',
		target_playlist: c.targetPlaylist ?? '',
		output_mode: p?.mode ?? 'mirror',
		end_action: c.endAction.toUpperCase(),
		output_clip: onAir ? String(onAir.clip) : '',
		output_clips: onAir ? String(onAir.clips) : '',
		output_speed: p ? percent(p.speed) : '',
		output_clip_remaining: seconds(p?.clipRemainingMs),
		tally: text(c.tally),
	}
}

/** Every variable; all empty without a connection, so that nothing old is shown as current. */
export function VariableValues(s: ReplayState | undefined): VariablesSchema {
	if (!s) return Object.fromEntries(Object.keys(definitions()).map((k) => [k, ''])) as VariablesSchema
	const [a, b] = [channelValues(s.a), channelValues(s.b)]
	const values = {
		...channelValues(channelOf(s)),
		mode: s.mode === 'AB' ? 'A|B' : s.mode,
		recording: s.recording ? 'on' : 'off',
	} as VariablesSchema
	for (const k of NAMES) {
		values[`a_${k}`] = a[k]
		values[`b_${k}`] = b[k]
	}
	for (const n of OUTPUTS) {
		values[`output_${n}_state`] = s.outputs.find((o) => o.id === n)?.state ?? 'off'
		values[`output_${n}_source`] = s.outputSources[n - 1] ?? ''
	}
	for (const n of TAGS) values[`tag_${n}`] = s.tags?.[n - 1]?.name ?? ''
	return values
}
