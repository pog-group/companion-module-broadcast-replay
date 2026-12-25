import type {
	CompanionFeedbackDefinitions,
	CompanionInputFieldDropdown,
	CompanionOptionValues,
	SomeCompanionFeedbackInputField,
} from '@companion-module/base'
import type ModuleInstance from './main.js'
import { channelOf, sameTag, tagName, type ChannelState } from './api.js'

export type FeedbacksSchema = {
	recording: { type: 'boolean'; options: CompanionOptionValues }
	mode: { type: 'boolean'; options: { mode: string } }
	outputSource: { type: 'boolean'; options: { output: number; source: string } }
	rewindPlaying: { type: 'boolean'; options: { channel: string } }
	rewindLive: { type: 'boolean'; options: { channel: string } }
	camera: { type: 'boolean'; options: { camera: number; channel: string } }
	speed: { type: 'boolean'; options: { percent: number; channel: string } }
	hasIn: { type: 'boolean'; options: { channel: string } }
	hasOut: { type: 'boolean'; options: { channel: string } }
	clipSelected: { type: 'boolean'; options: { channel: string } }
	clipTagged: { type: 'boolean'; options: { by: string; number: number; tag: string; channel: string } }
	outputPlaying: { type: 'boolean'; options: { channel: string } }
	endAction: { type: 'boolean'; options: { action: string; channel: string } }
	outputPaused: { type: 'boolean'; options: { channel: string } }
	outputState: { type: 'boolean'; options: { output: number; state: string } }
}

const GREEN = 0x00a651
const RED = 0xd0021b
const AMBER = 0xe0a000
const BLUE = 0x1f5fbf

export const CAMERA_CHOICES = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, label: `Camera ${i + 1}` }))
export const OUTPUT_CHOICES = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, label: `Output ${i + 1}` }))

export const MODE_CHOICES = [
	{ id: 'AB', label: 'A|B (both as one)' },
	{ id: 'A', label: 'A' },
	{ id: 'B', label: 'B' },
]

/** Which tag: by its place in the project's list, or by its name. */
export const TAG_FIELDS: SomeCompanionFeedbackInputField<'by' | 'number' | 'tag'>[] = [
	{
		id: 'by',
		type: 'dropdown',
		label: 'Tag',
		choices: [
			{ id: 'number', label: 'By its number in the project’s list' },
			{ id: 'name', label: 'By its name' },
		],
		default: 'number',
		// Read by the visibility expressions: never an expression itself.
		disableAutoExpression: true,
	},
	{
		id: 'number',
		type: 'dropdown',
		label: 'Number',
		choices: Array.from({ length: 9 }, (_, i) => ({ id: i + 1, label: `Tag ${i + 1}` })),
		default: 1,
		isVisibleExpression: '$(options:by) == "number"',
	},
	{
		id: 'tag',
		type: 'textinput',
		label: 'Name',
		default: '',
		useVariables: true,
		isVisibleExpression: '$(options:by) == "name"',
	},
]

const channel: { id: 'channel' } & Omit<CompanionInputFieldDropdown, 'id'> = {
	id: 'channel',
	type: 'dropdown',
	label: 'Channel',
	choices: [
		{ id: 'selected', label: 'The controlled one' },
		{ id: 'A', label: 'A' },
		{ id: 'B', label: 'B' },
	],
	default: 'selected',
}

export function UpdateFeedbacks(self: ModuleInstance): void {
	self.setFeedbackDefinitions(FeedbackDefinitions(self))
}

/** Without a connection every feedback is off: nothing is known then. */
export function FeedbackDefinitions(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbacksSchema> {
	/** The channel a feedback looks at (the controlled one when none is set). */
	const on = (o: { channel?: unknown }): ChannelState | undefined => self.state && channelOf(self.state, o.channel)
	return {
		recording: {
			type: 'boolean',
			name: 'REC is on',
			options: [],
			defaultStyle: { bgcolor: RED, color: 0xffffff },
			callback: () => self.state?.recording === true,
		},
		mode: {
			type: 'boolean',
			name: 'Controlled: A|B, A or B',
			options: [{ id: 'mode', type: 'dropdown', label: 'Control', choices: MODE_CHOICES, default: 'AB' }],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => self.state?.mode === f.options.mode,
		},
		outputSource: {
			type: 'boolean',
			name: 'Output (1-4) sends channel',
			options: [
				{ id: 'output', type: 'dropdown', label: 'Output', choices: OUTPUT_CHOICES, default: 1 },
				{
					id: 'source',
					type: 'dropdown',
					label: 'Channel',
					choices: [
						{ id: 'A', label: 'A' },
						{ id: 'B', label: 'B' },
					],
					default: 'A',
				},
			],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => self.state?.outputSources[Number(f.options.output) - 1] === f.options.source,
		},
		rewindPlaying: {
			type: 'boolean',
			name: 'Rewind is playing',
			options: [channel],
			defaultStyle: { bgcolor: GREEN, color: 0xffffff },
			callback: (f) => on(f.options)?.playing === true,
		},
		rewindLive: {
			type: 'boolean',
			name: 'Rewind is live',
			options: [channel],
			defaultStyle: { bgcolor: RED, color: 0xffffff },
			callback: (f) => on(f.options)?.live === true,
		},
		camera: {
			type: 'boolean',
			name: 'Rewind shows camera',
			options: [{ id: 'camera', type: 'dropdown', label: 'Camera', choices: CAMERA_CHOICES, default: 1 }, channel],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => on(f.options)?.camera === Number(f.options.camera),
		},
		speed: {
			type: 'boolean',
			name: 'Speed is (percent)',
			description: 'The playlist’s speed while one plays, else the Rewind speed.',
			options: [
				{ id: 'percent', type: 'number', label: 'Percent', min: 0, max: 200, default: 100, asInteger: true },
				channel,
			],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => {
				const c = on(f.options)
				if (!c) return false
				const speed = c.playlist?.mode === 'playlist' ? c.playlist.speed : c.speed
				return Math.round(speed * 100) === Number(f.options.percent)
			},
		},
		hasIn: {
			type: 'boolean',
			name: 'An IN point is set',
			options: [channel],
			defaultStyle: { bgcolor: AMBER, color: 0x000000 },
			callback: (f) => on(f.options)?.inOut.in != null,
		},
		hasOut: {
			type: 'boolean',
			name: 'An OUT point is set',
			options: [channel],
			defaultStyle: { bgcolor: AMBER, color: 0x000000 },
			callback: (f) => on(f.options)?.inOut.out != null,
		},
		clipSelected: {
			type: 'boolean',
			name: 'A clip is selected',
			options: [channel],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => on(f.options)?.clip != null,
		},
		clipTagged: {
			type: 'boolean',
			name: 'The clip has the tag (the one made last, or the selected one)',
			options: [...TAG_FIELDS, channel],
			defaultStyle: { bgcolor: GREEN, color: 0xffffff },
			callback: (f) => {
				const tag = tagName(self.state, f.options.by, f.options.number, f.options.tag)
				const c = on(f.options)
				const clip = c?.tagClip === undefined ? c?.clip : c.tagClip
				return tag !== '' && (clip?.tags ?? []).some((t) => sameTag(t, tag))
			},
		},
		outputPlaying: {
			type: 'boolean',
			name: 'A playlist is playing',
			options: [channel],
			defaultStyle: { bgcolor: GREEN, color: 0xffffff },
			callback: (f) => {
				const p = on(f.options)?.playlist
				return p?.mode === 'playlist' && !p.paused
			},
		},
		outputPaused: {
			type: 'boolean',
			name: 'The playlist is paused',
			options: [channel],
			defaultStyle: { bgcolor: AMBER, color: 0x000000 },
			callback: (f) => {
				const p = on(f.options)?.playlist
				return p?.mode === 'playlist' && p.paused
			},
		},
		endAction: {
			type: 'boolean',
			name: 'End of playlist is (Loop / Hold / Exit)',
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'After the last clip',
					choices: [
						{ id: 'loop', label: 'Loop' },
						{ id: 'hold', label: 'Hold' },
						{ id: 'exit', label: 'Exit' },
					],
					default: 'loop',
				},
				channel,
			],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => on(f.options)?.endAction === f.options.action,
		},
		outputState: {
			type: 'boolean',
			name: 'Output (1-4) state',
			options: [
				{ id: 'output', type: 'dropdown', label: 'Output', choices: OUTPUT_CHOICES, default: 1 },
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					choices: [
						{ id: 'live', label: 'Live (running)' },
						{ id: 'connecting', label: 'Connecting' },
						{ id: 'error', label: 'Error' },
						{ id: 'off', label: 'Off' },
					],
					default: 'live',
				},
			],
			defaultStyle: { bgcolor: GREEN, color: 0xffffff },
			callback: (f) => {
				if (!self.state) return false
				const o = self.state.outputs.find((x) => x.id === Number(f.options.output))
				return (o?.state ?? 'off') === f.options.state
			},
		},
	}
}
