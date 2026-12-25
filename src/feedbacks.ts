import type { CompanionFeedbackDefinitions, CompanionOptionValues } from '@companion-module/base'
import type ModuleInstance from './main.js'

export type FeedbacksSchema = {
	recording: { type: 'boolean'; options: CompanionOptionValues }
	rewindPlaying: { type: 'boolean'; options: CompanionOptionValues }
	rewindLive: { type: 'boolean'; options: CompanionOptionValues }
	camera: { type: 'boolean'; options: { camera: number } }
	speed: { type: 'boolean'; options: { percent: number } }
	hasIn: { type: 'boolean'; options: CompanionOptionValues }
	hasOut: { type: 'boolean'; options: CompanionOptionValues }
	clipSelected: { type: 'boolean'; options: CompanionOptionValues }
	outputPlaying: { type: 'boolean'; options: CompanionOptionValues }
	endAction: { type: 'boolean'; options: { action: string } }
	outputPaused: { type: 'boolean'; options: CompanionOptionValues }
	outputState: { type: 'boolean'; options: { output: number; state: string } }
}

const GREEN = 0x00a651
const RED = 0xd0021b
const AMBER = 0xe0a000
const BLUE = 0x1f5fbf

export const CAMERA_CHOICES = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, label: `Camera ${i + 1}` }))
export const OUTPUT_CHOICES = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, label: `Output ${i + 1}` }))

export function UpdateFeedbacks(self: ModuleInstance): void {
	self.setFeedbackDefinitions(FeedbackDefinitions(self))
}

/** Without a connection every feedback is off: nothing is known then. */
export function FeedbackDefinitions(self: ModuleInstance): CompanionFeedbackDefinitions<FeedbacksSchema> {
	return {
		recording: {
			type: 'boolean',
			name: 'REC is on',
			options: [],
			defaultStyle: { bgcolor: RED, color: 0xffffff },
			callback: () => self.state?.recording === true,
		},
		rewindPlaying: {
			type: 'boolean',
			name: 'Rewind is playing',
			options: [],
			defaultStyle: { bgcolor: GREEN, color: 0xffffff },
			callback: () => self.state?.rewind.playing === true,
		},
		rewindLive: {
			type: 'boolean',
			name: 'Rewind is live',
			options: [],
			defaultStyle: { bgcolor: RED, color: 0xffffff },
			callback: () => self.state?.rewind.live === true,
		},
		camera: {
			type: 'boolean',
			name: 'Rewind shows camera',
			options: [{ id: 'camera', type: 'dropdown', label: 'Camera', choices: CAMERA_CHOICES, default: 1 }],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => self.state?.rewind.camera === Number(f.options.camera),
		},
		speed: {
			type: 'boolean',
			name: 'Speed is (percent)',
			description: 'The speed Output plays at while a playlist plays, else the Rewind speed.',
			options: [{ id: 'percent', type: 'number', label: 'Percent', min: 0, max: 200, default: 100, asInteger: true }],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => {
				const s = self.state
				if (!s) return false
				const speed = s.output && s.output.mode === 'playlist' ? s.output.speed : s.rewind.speed
				return Math.round(speed * 100) === Number(f.options.percent)
			},
		},
		hasIn: {
			type: 'boolean',
			name: 'An IN point is set',
			options: [],
			defaultStyle: { bgcolor: AMBER, color: 0x000000 },
			callback: () => self.state?.inOut.in != null,
		},
		hasOut: {
			type: 'boolean',
			name: 'An OUT point is set',
			options: [],
			defaultStyle: { bgcolor: AMBER, color: 0x000000 },
			callback: () => self.state?.inOut.out != null,
		},
		clipSelected: {
			type: 'boolean',
			name: 'A clip is selected',
			options: [],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: () => self.state?.clip != null,
		},
		outputPlaying: {
			type: 'boolean',
			name: 'Output is playing a playlist',
			options: [],
			defaultStyle: { bgcolor: GREEN, color: 0xffffff },
			callback: () => self.state?.output?.mode === 'playlist' && !self.state.output.paused,
		},
		outputPaused: {
			type: 'boolean',
			name: 'Output is paused',
			options: [],
			defaultStyle: { bgcolor: AMBER, color: 0x000000 },
			callback: () => self.state?.output?.mode === 'playlist' && self.state.output.paused,
		},
		endAction: {
			type: 'boolean',
			name: 'Output: end of playlist is (Loop / Hold / Exit)',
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
			],
			defaultStyle: { bgcolor: BLUE, color: 0xffffff },
			callback: (f) => self.state?.endAction === f.options.action,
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
