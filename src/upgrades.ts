import type {
	CompanionMigrationAction,
	CompanionStaticUpgradeProps,
	CompanionStaticUpgradeResult,
	CompanionStaticUpgradeScript,
	CompanionUpgradeContext,
} from '@companion-module/base'
import type { ModuleConfig } from './config.js'

type Mapped = { actionId: string; options: Record<string, unknown> }

/** 0.1.x: one action per API command → a few actions with a selector. */
const OLD_ACTIONS: Record<string, (o: CompanionMigrationAction['options']) => Mapped> = {
	selectCamera: (o) => ({ actionId: 'replayCamera', options: { mode: 'select', camera: o.camera } }),
	nextCamera: () => ({ actionId: 'replayCamera', options: { mode: 'next' } }),
	prevCamera: () => ({ actionId: 'replayCamera', options: { mode: 'prev' } }),
	togglePlay: () => ({ actionId: 'replayTransport', options: { action: 'playPause' } }),
	live: () => ({ actionId: 'replayTransport', options: { action: 'live' } }),
	step: (o) => ({ actionId: 'replayTransport', options: { action: 'step', amount: o.frames } }),
	seek: (o) => ({ actionId: 'replayTransport', options: { action: 'seek', amount: o.ms } }),
	speed: (o) => ({ actionId: 'replaySpeed', options: { mode: 'set', percent: o.percent } }),
	speedStep: (o) => ({ actionId: 'replaySpeed', options: { mode: 'step', delta: o.percent } }),
	markIn: () => ({ actionId: 'replayMark', options: { kind: 'in' } }),
	markOut: () => ({ actionId: 'replayMark', options: { kind: 'out' } }),
	clearInOut: () => ({ actionId: 'replayMark', options: { kind: 'cancel' } }),
	gotoIn: () => ({ actionId: 'replayEvent', options: { action: 'gotoIn' } }),
	gotoOut: () => ({ actionId: 'replayEvent', options: { action: 'gotoOut' } }),
	createClip: () => ({ actionId: 'replayEvent', options: { action: 'createClip' } }),
	markLive: () => ({ actionId: 'replayEvent', options: { action: 'markLive' } }),
	markHere: () => ({ actionId: 'replayEvent', options: { action: 'markHere' } }),
	nextTargetPlaylist: () => ({ actionId: 'replayEvent', options: { action: 'nextTargetPlaylist' } }),
	selectPrevClip: () => ({ actionId: 'replaySelect', options: { direction: 'prev' } }),
	selectNextClip: () => ({ actionId: 'replaySelect', options: { direction: 'next' } }),
	adjustPoint: (o) => ({ actionId: 'replayAdjust', options: { point: o.point } }),
	nudgePoint: (o) => ({
		actionId: 'replayMove',
		options: { point: o.point, amount: o.amount, unit: o.unit, target: o.target },
	}),
	outputPlay: () => ({ actionId: 'outputControl', options: { action: 'play' } }),
	outputPause: () => ({ actionId: 'outputControl', options: { action: 'pause' } }),
	outputStop: () => ({ actionId: 'outputControl', options: { action: 'stop' } }),
	nextClip: () => ({ actionId: 'outputControl', options: { action: 'next' } }),
	prevClip: () => ({ actionId: 'outputControl', options: { action: 'prev' } }),
	startOutput: (o) => ({ actionId: 'outputStream', options: { output: o.output, mode: 'start' } }),
	stopOutput: (o) => ({ actionId: 'outputStream', options: { output: o.output, mode: 'stop' } }),
	toggleOutput: (o) => ({ actionId: 'outputStream', options: { output: o.output, mode: 'toggle' } }),
	startRecording: () => ({ actionId: 'recording', options: { mode: 'start' } }),
	stopRecording: () => ({ actionId: 'recording', options: { mode: 'stop' } }),
	toggleRecording: () => ({ actionId: 'recording', options: { mode: 'toggle' } }),
}

export const UpgradeScripts: CompanionStaticUpgradeScript<ModuleConfig>[] = [
	function actionsWithSelectors(
		_context: CompanionUpgradeContext<ModuleConfig>,
		props: CompanionStaticUpgradeProps<ModuleConfig, undefined>,
	): CompanionStaticUpgradeResult<ModuleConfig, undefined> {
		const updatedActions: CompanionMigrationAction[] = []
		for (const action of props.actions) {
			const map = OLD_ACTIONS[action.actionId]
			if (!map) continue
			const { actionId, options } = map(action.options)
			action.actionId = actionId
			action.options = options as CompanionMigrationAction['options']
			updatedActions.push(action)
		}
		return { updatedConfig: null, updatedActions, updatedFeedbacks: [] }
	},
]
