import type {
	CompanionActionDefinitions,
	CompanionOptionValues,
	SomeCompanionActionInputField,
} from '@companion-module/base'
import type ModuleInstance from './main.js'
import { channelOf, tagName, type ReplayState } from './api.js'
import { CAMERA_CHOICES, MODE_CHOICES, OUTPUT_CHOICES, TAG_FIELDS } from './feedbacks.js'

type Options = CompanionOptionValues

/**
 * A few actions with a selector each (like vMix's "Replay" functions), not one
 * action per API command.
 */
export type ActionIds =
	| 'replayChannels'
	| 'replayCamera'
	| 'replayTransport'
	| 'replaySpeed'
	| 'replayMark'
	| 'replayEvent'
	| 'replaySelect'
	| 'replayAdjust'
	| 'replayMove'
	| 'clipLast'
	| 'quickClip'
	| 'clipTag'
	| 'outputPlayClips'
	| 'outputControl'
	| 'outputExit'
	| 'outputStream'
	| 'outputSource'
	| 'recording'

export type ActionsSchema = Record<ActionIds, { options: Options }>

type Field = SomeCompanionActionInputField
type Choices = { id: string; label: string }[]

const dropdown = (id: string, label: string, choices: Choices, def: string, visible?: string): Field => ({
	id,
	type: 'dropdown',
	label,
	choices,
	default: def,
	// The selector's value is read by the visibility expressions: it is never an expression itself.
	disableAutoExpression: true,
	...(visible ? { isVisibleExpression: visible } : {}),
})
const is = (field: string, ...values: string[]): string =>
	values.map((v) => `$(options:${field}) == "${v}"`).join(' || ')

const POINTS: Choices = [
	{ id: 'in', label: 'In point' },
	{ id: 'out', label: 'Out point' },
]
const point = dropdown('point', 'Point', POINTS, 'in')

export const MARK_KINDS: Choices = [
	{ id: 'in', label: 'Mark In' },
	{ id: 'out', label: 'Mark Out' },
	{ id: 'cancel', label: 'Cancel' },
	{ id: 'inLive', label: 'Mark In live' },
	{ id: 'inOut', label: 'Mark In-Out (+ duration)' },
	{ id: 'inOutLive', label: 'Mark In-Out live (+ duration)' },
	{ id: 'inOutFuture', label: 'Mark In-Out future (+ duration)' },
]

export const EXIT_MODES: Choices = [
	{ id: 'loop', label: 'Loop' },
	{ id: 'hold', label: 'Hold' },
	{ id: 'exit', label: 'Exit' },
]

interface Def {
	name: string
	description?: string
	/** Acts on a channel: gets the Channel selector. */
	channel?: true
	options?: Field[]
}

const CHANNEL = dropdown(
	'channel',
	'Channel',
	[
		{ id: 'selected', label: 'The controlled one' },
		{ id: 'A', label: 'A' },
		{ id: 'B', label: 'B' },
		{ id: 'AB', label: 'A and B' },
	],
	'selected',
)

export const DEFS: Record<ActionIds, Def> = {
	replayChannels: {
		name: 'Replay: Control A|B, A or B',
		description:
			'A|B controls both channels as one. Back to A|B, B shows what A shows at once: a playlist on B ends without asking.',
		options: [dropdown('mode', 'Control', MODE_CHOICES, 'AB')],
	},
	replayCamera: {
		name: 'Replay: Select Camera',
		channel: true,
		options: [
			dropdown(
				'mode',
				'Camera',
				[
					{ id: 'select', label: 'Select a camera' },
					{ id: 'next', label: 'Next camera with a feed' },
					{ id: 'prev', label: 'Previous camera with a feed' },
				],
				'select',
			),
			{
				id: 'camera',
				type: 'dropdown',
				label: 'Camera',
				choices: CAMERA_CHOICES,
				default: 1,
				isVisibleExpression: is('mode', 'select'),
			},
		],
	},
	replayTransport: {
		name: 'Replay: Transport',
		channel: true,
		options: [
			dropdown(
				'action',
				'Function',
				[
					{ id: 'playPause', label: 'Play / Pause' },
					{ id: 'live', label: 'Back to Live' },
					{ id: 'step', label: 'Step frames' },
					{ id: 'seek', label: 'Jump milliseconds' },
				],
				'playPause',
			),
			{
				id: 'amount',
				type: 'number',
				label: 'Amount (±)',
				min: -3_600_000,
				max: 3_600_000,
				default: 1,
				isVisibleExpression: is('action', 'step', 'seek'),
				description: 'Frames or milliseconds, negative = back. Pauses Rewind.',
			},
		],
	},
	replaySpeed: {
		name: 'Replay: Change Speed',
		channel: true,
		description: 'The T-bar: the playlist while one plays, else Rewind. 100 = normal speed.',
		options: [
			dropdown(
				'mode',
				'Mode',
				[
					{ id: 'set', label: 'Set speed' },
					{ id: 'step', label: 'Change by percent points' },
				],
				'set',
			),
			{
				id: 'percent',
				type: 'number',
				label: 'Speed (0-200 %)',
				min: 0,
				max: 200,
				default: 50,
				isVisibleExpression: is('mode', 'set'),
			},
			{
				id: 'delta',
				type: 'number',
				label: 'Change (± %)',
				min: -200,
				max: 200,
				default: 5,
				isVisibleExpression: is('mode', 'step'),
			},
		],
	},
	replayMark: {
		name: 'Replay: Mark Functions',
		channel: true,
		description:
			'In-Out marks the duration before the Rewind position; In-Out live the last duration of live; In-Out future starts at the Rewind position and ends the duration later. The clip is made when Settings › Playback says so.',
		options: [
			dropdown('kind', 'Function', MARK_KINDS, 'in'),
			{
				id: 'ms',
				type: 'number',
				label: 'Duration (milliseconds)',
				min: 40,
				max: 3_600_000,
				default: 5000,
				asInteger: true,
				isVisibleExpression: is('kind', 'inOut', 'inOutLive', 'inOutFuture'),
			},
		],
	},
	replayEvent: {
		name: 'Replay: Event Functions',
		channel: true,
		options: [
			dropdown(
				'action',
				'Function',
				[
					{ id: 'createClip', label: 'Create event from In / Out' },
					{ id: 'gotoIn', label: 'Go to In' },
					{ id: 'gotoOut', label: 'Go to Out' },
					{ id: 'markLive', label: 'Custom mark on live' },
					{ id: 'markHere', label: 'Custom mark at Rewind position' },
					{ id: 'nextTargetPlaylist', label: 'Next target playlist' },
				],
				'createClip',
			),
		],
	},
	replaySelect: {
		name: 'Replay: Select Event',
		channel: true,
		description:
			'Cues the previous / next clip of the playlist and shows its IN in Rewind, ready to adjust. Not the same as Playlist: Next / Previous.',
		options: [
			dropdown(
				'direction',
				'Event',
				[
					{ id: 'prev', label: 'Previous event' },
					{ id: 'next', label: 'Next event' },
				],
				'next',
			),
		],
	},
	replayAdjust: {
		name: 'Replay: Set Selected Event In/Out here',
		channel: true,
		description: 'Sets the selected clip’s In or Out to the picture Rewind shows now.',
		options: [point],
	},
	replayMove: {
		name: 'Replay: Move Selected Event In/Out',
		channel: true,
		description:
			'Moves the selected clip’s In or Out earlier (negative) or later (positive), then Rewind goes to the new point, every press.',
		options: [
			dropdown(
				'point',
				'Function',
				[
					{ id: 'in', label: 'Move In Point' },
					{ id: 'out', label: 'Move Out Point' },
				],
				'in',
			),
			{ id: 'amount', type: 'number', label: 'Value (±)', min: -100_000, max: 100_000, default: 10 },
			dropdown(
				'unit',
				'Unit',
				[
					{ id: 'frames', label: 'Frames' },
					{ id: 'ms', label: 'Milliseconds' },
				],
				'frames',
			),
			dropdown(
				'target',
				'Moves',
				[
					{ id: 'clip', label: 'The selected event' },
					{ id: 'auto', label: 'Pending In / Out if set, else the selected event' },
					{ id: 'points', label: 'The pending In / Out' },
				],
				'clip',
			),
		],
	},
	clipLast: {
		name: 'Replay: Quick Event (last X milliseconds)',
		channel: true,
		description: 'Of live now, or ending where Rewind is. The clip goes into the channel’s selected playlist.',
		options: [
			dropdown(
				'from',
				'From',
				[
					{ id: 'live', label: 'Live' },
					{ id: 'position', label: 'Current Rewind position' },
				],
				'live',
			),
			{ id: 'ms', type: 'number', label: 'Milliseconds', min: 40, max: 3_600_000, default: 5000, asInteger: true },
		],
	},
	quickClip: {
		name: 'Replay: Quick Event (Settings › Playback)',
		channel: true,
		options: [
			dropdown(
				'id',
				'Quick clip',
				[1, 2, 3].flatMap((n) => [
					{ id: `quickLive${n}`, label: `Live ${n}` },
					{ id: `quickRewind${n}`, label: `Rewind ${n}` },
				]),
				'quickLive1',
			),
		],
	},
	clipTag: {
		name: 'Replay: Tag Event',
		channel: true,
		description:
			'The event made last, or the selected one once another has been selected. A tag typed by name joins the project’s tags. Needs Broadcast Replay 0.14.0.',
		options: [
			...TAG_FIELDS,
			dropdown(
				'state',
				'Function',
				[
					{ id: 'toggle', label: 'Put on / take off' },
					{ id: 'on', label: 'Put on' },
					{ id: 'off', label: 'Take off' },
				],
				'toggle',
			),
		],
	},
	outputPlayClips: {
		name: 'Playlist: Play Events',
		channel: true,
		description: 'Plays on the channel. Select an event first with Replay: Select Event.',
		options: [
			dropdown(
				'scope',
				'Play',
				[
					{ id: 'all', label: 'All (every playlist)' },
					{ id: 'selected', label: 'Selected event only' },
					{ id: 'fromSelected', label: 'From the selected event and below' },
				],
				'all',
			),
		],
	},
	outputControl: {
		name: 'Playlist: Playback Control',
		channel: true,
		description: 'Stop goes back to where Rewind was (quits playing).',
		options: [
			dropdown(
				'action',
				'Function',
				[
					{ id: 'play', label: 'Play (start or resume)' },
					{ id: 'pause', label: 'Pause / Resume' },
					{ id: 'stop', label: 'Stop (quit playing)' },
					{ id: 'next', label: 'Next event' },
					{ id: 'prev', label: 'Previous event' },
				],
				'pause',
			),
		],
	},
	outputExit: {
		name: 'Playlist: End of Playlist',
		channel: true,
		description: 'What the channel does after the last clip.',
		options: [
			dropdown(
				'action',
				'After the last clip',
				[...EXIT_MODES, { id: 'cycle', label: 'Cycle Loop → Hold → Exit' }],
				'exit',
			),
		],
	},
	outputStream: {
		name: 'Output: Start / Stop Stream (SRT / RTMP / UDP / Decklink / file)',
		options: [
			{ id: 'output', type: 'dropdown', label: 'Output', choices: OUTPUT_CHOICES, default: 1 },
			dropdown(
				'mode',
				'Function',
				[
					{ id: 'toggle', label: 'Start / Stop' },
					{ id: 'start', label: 'Start' },
					{ id: 'stop', label: 'Stop' },
				],
				'toggle',
			),
		],
	},
	outputSource: {
		name: 'Output: Send Channel A or B',
		description: 'While the output runs this is a cut: it does not restart.',
		options: [
			{ id: 'output', type: 'dropdown', label: 'Output', choices: OUTPUT_CHOICES, default: 1 },
			dropdown(
				'source',
				'Channel',
				[
					{ id: 'A', label: 'A' },
					{ id: 'B', label: 'B' },
					{ id: 'toggle', label: 'Swap A / B' },
				],
				'A',
			),
		],
	},
	recording: {
		name: 'Recording',
		options: [
			dropdown(
				'mode',
				'Function',
				[
					{ id: 'toggle', label: 'Start / Stop' },
					{ id: 'start', label: 'Start' },
					{ id: 'stop', label: 'Stop' },
				],
				'toggle',
			),
		],
	},
}

/** A number, also when an expression gave it as text; nothing stays nothing (the app's default). */
const num = (v: unknown): number | undefined => (v === undefined || v === '' ? undefined : Number(v))

/** An option value as text. */
const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')

export interface ApiCall {
	command: string
	params: Record<string, unknown>
}

const CONTROL_COMMANDS: Record<string, string> = {
	play: 'outputPlay',
	pause: 'outputPause',
	stop: 'outputStop',
	next: 'nextClip',
	prev: 'prevClip',
}

const onOff = (mode: unknown, on: boolean, start: string, stop: string): string =>
	mode === 'start' ? start : mode === 'stop' ? stop : on ? stop : start

/** An action and its options → the API command (docs/API.md) to send. */
export function apiCall(id: ActionIds, o: Options, state: ReplayState | undefined): ApiCall {
	const c = commandOf(id, o, state)
	// Without `channel` a command acts on the controlled one (also buttons made before 0.3.0).
	const channel = str(o.channel)
	if (!DEFS[id].channel || !['A', 'B', 'AB'].includes(channel) || c.command === 'markLive') return c
	return { command: c.command, params: { ...c.params, channel } }
}

function commandOf(id: ActionIds, o: Options, state: ReplayState | undefined): ApiCall {
	const call = (command: string, params: Record<string, unknown> = {}): ApiCall => ({ command, params })
	switch (id) {
		case 'replayChannels':
			return call('setMode', { mode: o.mode })
		case 'replayCamera':
			return o.mode === 'next'
				? call('nextCamera')
				: o.mode === 'prev'
					? call('prevCamera')
					: call('selectCamera', { camera: num(o.camera) })
		case 'replayTransport':
			return o.action === 'step'
				? call('step', { frames: num(o.amount) })
				: o.action === 'seek'
					? call('seek', { ms: num(o.amount) })
					: call(o.action === 'live' ? 'live' : 'togglePlay')
		case 'replaySpeed':
			return o.mode === 'step'
				? call('speedStep', { percent: num(o.delta) })
				: call('speed', { percent: num(o.percent) })
		case 'replayMark':
			switch (o.kind) {
				case 'in':
					return call('markIn')
				case 'out':
					return call('markOut')
				case 'cancel':
					return call('clearInOut')
				default:
					return call('markRange', { kind: o.kind, ms: num(o.ms) })
			}
		case 'replayEvent':
			return call(str(o.action))
		case 'replaySelect':
			return call(o.direction === 'prev' ? 'selectPrevClip' : 'selectNextClip')
		case 'replayAdjust':
			return call('adjustPoint', { point: o.point })
		case 'replayMove':
			return call('nudgePoint', { point: o.point, amount: num(o.amount), unit: o.unit, target: o.target })
		case 'clipLast':
			return call('clipLast', { from: o.from, ms: num(o.ms) })
		case 'quickClip':
			return call('quickClip', { id: o.id })
		case 'clipTag':
			// By number the app only toggles: to put on or take off, the tag goes by its name.
			return o.by !== 'name' && o.state === 'toggle'
				? call('quickTag', { number: num(o.number) })
				: call('tagClip', { tag: tagName(state, o.by, o.number, o.tag), state: o.state })
		case 'outputPlayClips':
			return call('playClips', { scope: o.scope })
		case 'outputControl':
			return call(CONTROL_COMMANDS[str(o.action)] ?? 'outputPause')
		case 'outputExit': {
			if (o.action !== 'cycle') return call('setEndAction', { action: o.action })
			const order = EXIT_MODES.map((m) => m.id)
			const next =
				order[
					(order.indexOf(state ? channelOf(state, o.channel === 'AB' ? 'A' : o.channel).endAction : 'exit') + 1) %
						order.length
				]
			return call('setEndAction', { action: next })
		}
		case 'outputStream': {
			const on = state?.outputs.some((x) => x.id === Number(o.output)) ?? false
			return call(onOff(o.mode, on, 'startOutput', 'stopOutput'), { output: num(o.output) })
		}
		case 'outputSource': {
			const now = state?.outputSources[Number(o.output) - 1] ?? 'A'
			return call('setOutputSource', {
				output: num(o.output),
				source: o.source === 'toggle' ? (now === 'A' ? 'B' : 'A') : o.source,
			})
		}
		case 'recording':
			return call(onOff(o.mode, state?.recording === true, 'startRecording', 'stopRecording'))
	}
}

/** The option fields of an action, the Channel selector included. */
export const optionsOf = (id: ActionIds): Field[] => [
	...(DEFS[id].options ?? []),
	...(DEFS[id].channel ? [CHANNEL] : []),
]

export function UpdateActions(self: ModuleInstance): void {
	const defs = {} as CompanionActionDefinitions<ActionsSchema>
	for (const [id, def] of Object.entries(DEFS) as [ActionIds, Def][]) {
		defs[id] = {
			name: def.name,
			description: def.description,
			options: optionsOf(id),
			callback: async (event) => {
				const { command, params } = apiCall(id, event.options, self.state)
				const result = await self.client?.command(command, params)
				if (!result) self.log('warn', `${def.name}: not connected`)
				else if (!result.ok) self.log('warn', `${def.name}: ${result.error ?? 'refused'}`)
			},
		}
	}
	self.setActionDefinitions(defs)
}
