import type {
	CompanionActionDefinitions,
	CompanionOptionValues,
	SomeCompanionActionInputField,
} from '@companion-module/base'
import type ModuleInstance from './main.js'
import { CAMERA_CHOICES, OUTPUT_CHOICES } from './feedbacks.js'

type Options = CompanionOptionValues

export type ActionIds =
	| 'selectCamera'
	| 'nextCamera'
	| 'prevCamera'
	| 'togglePlay'
	| 'live'
	| 'step'
	| 'seek'
	| 'speed'
	| 'speedStep'
	| 'markIn'
	| 'markOut'
	| 'clearInOut'
	| 'gotoIn'
	| 'gotoOut'
	| 'createClip'
	| 'adjustPoint'
	| 'nudgePoint'
	| 'selectPrevClip'
	| 'selectNextClip'
	| 'clipLast'
	| 'quickClip'
	| 'markLive'
	| 'markHere'
	| 'nextTargetPlaylist'
	| 'outputPlay'
	| 'outputPause'
	| 'outputStop'
	| 'nextClip'
	| 'prevClip'
	| 'startOutput'
	| 'stopOutput'
	| 'toggleOutput'
	| 'startRecording'
	| 'stopRecording'
	| 'toggleRecording'

export type ActionsSchema = Record<ActionIds, { options: Options }>

type Field = SomeCompanionActionInputField

const point: Field = {
	id: 'point',
	type: 'dropdown',
	label: 'Point',
	choices: [
		{ id: 'in', label: 'IN' },
		{ id: 'out', label: 'OUT' },
	],
	default: 'in',
}
const camera: Field = { id: 'camera', type: 'dropdown', label: 'Camera', choices: CAMERA_CHOICES, default: 1 }
const output: Field = { id: 'output', type: 'dropdown', label: 'Output', choices: OUTPUT_CHOICES, default: 1 }

interface Def {
	name: string
	description?: string
	options?: Field[]
	/** The command in the app's API (docs/API.md); the action id when left out. */
	command?: string
	/** Options → the command's parameters (all options when left out). */
	params?: (o: Options) => Record<string, unknown>
}

const DEFS: Record<ActionIds, Def> = {
	selectCamera: { name: 'Rewind: select camera', options: [camera] },
	nextCamera: { name: 'Rewind: next camera with a feed' },
	prevCamera: { name: 'Rewind: previous camera with a feed' },
	togglePlay: { name: 'Rewind: play / pause' },
	live: { name: 'Rewind: back to live' },
	step: {
		name: 'Rewind: step frames',
		description: 'Pauses and moves by frames (negative = back).',
		options: [
			{ id: 'frames', type: 'number', label: 'Frames (±)', min: -1000, max: 1000, default: 1, asInteger: true },
		],
	},
	seek: {
		name: 'Rewind: jump by time',
		description: 'Pauses and moves by milliseconds (negative = back).',
		options: [
			{ id: 'ms', type: 'number', label: 'Milliseconds (±)', min: -3_600_000, max: 3_600_000, default: -10_000 },
		],
	},
	speed: {
		name: 'Speed: set (percent)',
		description: 'The T-bar: Output while a playlist plays, else Rewind. 100 = normal speed.',
		options: [{ id: 'percent', type: 'number', label: 'Percent', min: 0, max: 200, default: 50 }],
	},
	speedStep: {
		name: 'Speed: change by percent points',
		options: [{ id: 'percent', type: 'number', label: 'Percent (±)', min: -200, max: 200, default: 5 }],
	},
	markIn: { name: 'Mark IN' },
	markOut: {
		name: 'Mark OUT',
		description: 'With an IN set, the clip is made at once when Settings › Playback says so.',
	},
	clearInOut: { name: 'Clear pending IN / OUT' },
	gotoIn: { name: 'Go to IN' },
	gotoOut: { name: 'Go to OUT' },
	createClip: { name: 'Create clip from IN / OUT' },
	adjustPoint: {
		name: 'Adjust selected clip: IN / OUT = where Rewind is now',
		description:
			'Select a clip first (Select previous / next clip). Sets its IN or OUT to the picture Rewind shows now.',
		options: [point],
	},
	nudgePoint: {
		name: 'Move IN / OUT by frames or milliseconds',
		description:
			'Moves the selected clip’s IN or OUT earlier (negative) or later (positive), then Rewind goes to the new point, every press. With "auto", a pending IN / OUT is moved instead when one is set.',
		options: [
			point,
			{ id: 'amount', type: 'number', label: 'Amount (±)', min: -100_000, max: 100_000, default: 10 },
			{
				id: 'unit',
				type: 'dropdown',
				label: 'Unit',
				choices: [
					{ id: 'frames', label: 'Frames' },
					{ id: 'ms', label: 'Milliseconds' },
				],
				default: 'frames',
			},
			{
				id: 'target',
				type: 'dropdown',
				label: 'Moves',
				choices: [
					{ id: 'auto', label: 'Auto: pending point, else selected clip' },
					{ id: 'clip', label: 'The selected clip' },
					{ id: 'points', label: 'The pending IN / OUT' },
				],
				default: 'auto',
			},
		],
	},
	selectPrevClip: {
		name: 'Clip list: select previous clip',
		description:
			'Cues the previous clip of the playlist and shows its IN in Rewind, ready to adjust. Not the same as Output: previous clip.',
	},
	selectNextClip: {
		name: 'Clip list: select next clip',
		description:
			'Cues the next clip of the playlist and shows its IN in Rewind, ready to adjust. Not the same as Output: next clip.',
	},
	clipLast: {
		name: 'Clip the last X milliseconds',
		description: 'Of live now, or ending where Rewind is. The clip goes into the target playlist.',
		options: [
			{
				id: 'from',
				type: 'dropdown',
				label: 'From',
				choices: [
					{ id: 'live', label: 'Live' },
					{ id: 'position', label: 'Current Rewind position' },
				],
				default: 'live',
			},
			{ id: 'ms', type: 'number', label: 'Milliseconds', min: 40, max: 3_600_000, default: 5000, asInteger: true },
		],
	},
	quickClip: {
		name: 'Quick clip (Settings › Playback)',
		options: [
			{
				id: 'id',
				type: 'dropdown',
				label: 'Quick clip',
				choices: [1, 2, 3].flatMap((n) => [
					{ id: `quickLive${n}`, label: `Live ${n}` },
					{ id: `quickRewind${n}`, label: `Rewind ${n}` },
				]),
				default: 'quickLive1',
			},
		],
	},
	markLive: { name: 'Custom mark on the live feed' },
	markHere: { name: 'Custom mark at the Rewind position' },
	nextTargetPlaylist: { name: 'Next target playlist' },
	outputPlay: { name: 'Output: play' },
	outputPause: { name: 'Output: pause / resume' },
	outputStop: { name: 'Output: stop (mirror Rewind)' },
	nextClip: { name: 'Output: next clip' },
	prevClip: { name: 'Output: previous clip' },
	startOutput: { name: 'Start output (SRT / RTMP / UDP / file)', options: [output] },
	stopOutput: { name: 'Stop output', options: [output] },
	toggleOutput: { name: 'Start / stop output', options: [output] },
	startRecording: { name: 'REC: start' },
	stopRecording: { name: 'REC: stop' },
	toggleRecording: { name: 'REC: start / stop' },
}

export function UpdateActions(self: ModuleInstance): void {
	const defs = {} as CompanionActionDefinitions<ActionsSchema>
	for (const [id, def] of Object.entries(DEFS) as [ActionIds, Def][]) {
		defs[id] = {
			name: def.name,
			description: def.description,
			options: def.options ?? [],
			callback: async (event) => {
				let command = def.command ?? id
				if (id === 'toggleRecording') command = self.state?.recording ? 'stopRecording' : 'startRecording'
				if (id === 'toggleOutput') {
					const on = self.state?.outputs.some((o) => o.id === Number(event.options.output))
					command = on ? 'stopOutput' : 'startOutput'
				}
				const result = await self.client?.command(command, def.params ? def.params(event.options) : event.options)
				if (!result) self.log('warn', `${def.name}: not connected`)
				else if (!result.ok) self.log('warn', `${def.name}: ${result.error ?? 'refused'}`)
			},
		}
	}
	self.setActionDefinitions(defs)
}
