import type {
	CompanionButtonStyleProps,
	CompanionPresetDefinitions,
	CompanionPresetSection,
	SomePresetActionEntry,
	SomePresetSimpleFeedbackEntry,
} from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import type { ActionIds } from './actions.js'

type Presets = CompanionPresetDefinitions<ModuleSchema>
type Feedback = {
	feedbackId: keyof ModuleSchema['feedbacks']
	options: Record<string, string | number | boolean>
	style?: undefined
}

const WHITE = 0xffffff
const DARK = 0x202428

export function UpdatePresets(self: ModuleInstance): void {
	const v = (name: string): string => `$(${self.label}:${name})`
	const presets: Presets = {}
	const sections: CompanionPresetSection<ModuleSchema>[] = []

	/** One button: a press runs one action. */
	const add = (
		group: string[],
		id: string,
		name: string,
		text: string,
		actionId: ActionIds,
		options: Record<string, string | number | boolean> = {},
		opts: { color?: number; bgcolor?: number; feedbacks?: Feedback[]; size?: CompanionButtonStyleProps['size'] } = {},
	): void => {
		const style: CompanionButtonStyleProps = {
			text,
			size: opts.size ?? 'auto',
			color: opts.color ?? WHITE,
			bgcolor: opts.bgcolor ?? DARK,
			show_topbar: false,
		}
		presets[id] = {
			type: 'simple',
			name,
			style,
			steps: [{ down: [{ actionId, options } as SomePresetActionEntry<ModuleSchema>], up: [] }],
			feedbacks: (opts.feedbacks ?? []).map((f) => ({
				feedbackId: f.feedbackId,
				options: f.options,
			})) as SomePresetSimpleFeedbackEntry<ModuleSchema>[],
		}
		group.push(id)
	}
	const section = (id: string, name: string, groups: { id: string; name: string; presets: string[] }[]): void => {
		sections.push({
			id,
			name,
			definitions: groups.map((g) => ({ id: g.id, name: g.name, type: 'simple' as const, presets: g.presets })),
		})
	}

	// ── Rewind ───────────────────────────────────────────────────────────────
	const transport: string[] = []
	add(
		transport,
		'rewind_playpause',
		'Rewind: play / pause',
		'PLAY\\nPAUSE',
		'togglePlay',
		{},
		{ feedbacks: [{ feedbackId: 'rewindPlaying', options: {} }] },
	)
	add(
		transport,
		'rewind_live',
		'Rewind: back to live',
		'LIVE',
		'live',
		{},
		{ bgcolor: 0x4a0d14, feedbacks: [{ feedbackId: 'rewindLive', options: {} }] },
	)
	add(transport, 'rewind_back_frame', 'Rewind: 1 frame back', '◀ 1f', 'step', { frames: -1 })
	add(transport, 'rewind_fwd_frame', 'Rewind: 1 frame forward', '1f ▶', 'step', { frames: 1 })
	add(transport, 'rewind_back_10s', 'Rewind: 10 s back', '◀◀ 10s', 'seek', { ms: -10_000 })
	add(transport, 'rewind_fwd_10s', 'Rewind: 10 s forward', '10s ▶▶', 'seek', { ms: 10_000 })
	add(
		transport,
		'rewind_timecode',
		'Rewind timecode',
		`${v('timecode')}\\n${v('rewind_state')}`,
		'togglePlay',
		{},
		{ size: '14' },
	)

	const speeds: string[] = []
	for (const pct of [25, 50, 75, 100]) {
		add(
			speeds,
			`speed_${pct}`,
			`Speed ${pct} %`,
			`${pct}%`,
			'speed',
			{ percent: pct },
			{ feedbacks: [{ feedbackId: 'speed', options: { percent: pct } }] },
		)
	}

	const cams: string[] = []
	for (let c = 1; c <= 10; c++) {
		add(
			cams,
			`camera_${c}`,
			`Select camera ${c}`,
			`CAM\\n${c}`,
			'selectCamera',
			{ camera: c },
			{ feedbacks: [{ feedbackId: 'camera', options: { camera: c } }] },
		)
	}
	add(cams, 'camera_prev', 'Previous camera', '◀ CAM', 'prevCamera')
	add(cams, 'camera_next', 'Next camera', 'CAM ▶', 'nextCamera')
	section('rewind', 'Rewind', [
		{ id: 'transport', name: 'Transport', presets: transport },
		{ id: 'speed', name: 'Speed', presets: speeds },
		{ id: 'cameras', name: 'Cameras', presets: cams },
	])

	// ── IN / OUT, clips ──────────────────────────────────────────────────────
	const marks: string[] = []
	add(
		marks,
		'mark_in',
		'Mark IN',
		`IN\\n${v('in_timecode')}`,
		'markIn',
		{},
		{ size: '14', feedbacks: [{ feedbackId: 'hasIn', options: {} }] },
	)
	add(
		marks,
		'mark_out',
		'Mark OUT',
		`OUT\\n${v('out_timecode')}`,
		'markOut',
		{},
		{ size: '14', feedbacks: [{ feedbackId: 'hasOut', options: {} }] },
	)
	add(marks, 'goto_in', 'Go to IN', 'GO TO\\nIN', 'gotoIn')
	add(marks, 'goto_out', 'Go to OUT', 'GO TO\\nOUT', 'gotoOut')
	add(marks, 'create_clip', 'Create clip', 'CLIP', 'createClip', {}, { bgcolor: 0x0b3d2a })
	add(marks, 'clear_inout', 'Clear IN / OUT', 'CLEAR\\nIN/OUT', 'clearInOut')

	const clipList: string[] = []
	add(clipList, 'clip_prev', 'Select previous clip', '◀ CLIP', 'selectPrevClip')
	add(
		clipList,
		'clip_info',
		'Selected clip',
		`${v('clip_index')}/${v('clip_count')}\\n${v('clip_name')}`,
		'selectNextClip',
		{},
		{ size: '14', feedbacks: [{ feedbackId: 'clipSelected', options: {} }] },
	)
	add(clipList, 'clip_next', 'Select next clip', 'CLIP ▶', 'selectNextClip')

	const adjust: string[] = []
	add(
		adjust,
		'adjust_in',
		'Adjust: clip IN = now',
		'ADJUST\\nIN',
		'adjustPoint',
		{ point: 'in' },
		{ bgcolor: 0x4a3a00 },
	)
	add(
		adjust,
		'adjust_out',
		'Adjust: clip OUT = now',
		'ADJUST\\nOUT',
		'adjustPoint',
		{ point: 'out' },
		{ bgcolor: 0x4a3a00 },
	)

	const nudgeIn: string[] = []
	const nudgeOut: string[] = []
	for (const [point, list] of [
		['in', nudgeIn],
		['out', nudgeOut],
	] as const) {
		const P = point.toUpperCase()
		for (const n of [-10, -5, -1, 1, 5, 10]) {
			add(
				list,
				`nudge_${point}_${n}f`,
				`Move ${P} ${n > 0 ? '+' : ''}${n} frames`,
				`${P}\\n${n > 0 ? '+' : ''}${n}f`,
				'nudgePoint',
				{ point, amount: n, unit: 'frames', target: 'auto' },
			)
		}
		for (const n of [-100, 100]) {
			add(
				list,
				`nudge_${point}_${n}ms`,
				`Move ${P} ${n > 0 ? '+' : ''}${n} ms`,
				`${P}\\n${n > 0 ? '+' : ''}${n}ms`,
				'nudgePoint',
				{ point, amount: n, unit: 'ms', target: 'auto' },
			)
		}
	}

	const quick: string[] = []
	for (const from of ['live', 'position'] as const) {
		for (const ms of [3000, 5000, 10_000, 15_000]) {
			const label = from === 'live' ? 'LIVE' : 'HERE'
			add(
				quick,
				`last_${from}_${ms}`,
				`Clip the last ${ms / 1000} s of ${from === 'live' ? 'live' : 'the Rewind position'}`,
				`CLIP ${label}\\n−${ms / 1000}s`,
				'clipLast',
				{ from, ms },
				{ bgcolor: 0x0b3d2a },
			)
		}
	}
	for (const n of [1, 2, 3]) {
		add(quick, `quick_live_${n}`, `Quick clip live ${n}`, `QUICK\\nLIVE ${n}`, 'quickClip', { id: `quickLive${n}` })
		add(quick, `quick_rewind_${n}`, `Quick clip rewind ${n}`, `QUICK\\nREW ${n}`, 'quickClip', {
			id: `quickRewind${n}`,
		})
	}
	section('clips', 'IN / OUT and clips', [
		{ id: 'marks', name: 'IN / OUT', presets: marks },
		{ id: 'clip_list', name: 'Clip list', presets: clipList },
		{ id: 'adjust', name: 'Adjust the selected clip', presets: adjust },
		{ id: 'nudge_in', name: 'Move IN', presets: nudgeIn },
		{ id: 'nudge_out', name: 'Move OUT', presets: nudgeOut },
		{ id: 'quick', name: 'Clip the last X', presets: quick },
	])

	// ── Output, outputs, REC ─────────────────────────────────────────────────
	const outp: string[] = []
	add(
		outp,
		'output_play',
		'Output: play',
		'PLAY',
		'outputPlay',
		{},
		{ feedbacks: [{ feedbackId: 'outputPlaying', options: {} }] },
	)
	add(
		outp,
		'output_pause',
		'Output: pause / resume',
		'PAUSE',
		'outputPause',
		{},
		{ feedbacks: [{ feedbackId: 'outputPaused', options: {} }] },
	)
	add(outp, 'output_stop', 'Output: stop', 'STOP', 'outputStop')
	add(outp, 'output_prev', 'Output: previous clip', '◀ PREV', 'prevClip')
	add(outp, 'output_next', 'Output: next clip', 'NEXT ▶', 'nextClip')

	const outs: string[] = []
	const outStartStop: string[] = []
	for (let n = 1; n <= 4; n++) {
		add(
			outs,
			`output_${n}_toggle`,
			`Start / stop output ${n}`,
			`OUT ${n}\\n${v(`output_${n}_state`)}`,
			'toggleOutput',
			{ output: n },
			{ size: '14', feedbacks: [{ feedbackId: 'outputState', options: { output: n, state: 'live' } }] },
		)
		add(
			outStartStop,
			`output_${n}_start`,
			`Start output ${n}`,
			`START\\nOUT ${n}`,
			'startOutput',
			{ output: n },
			{ bgcolor: 0x0b3d2a },
		)
		add(
			outStartStop,
			`output_${n}_stop`,
			`Stop output ${n}`,
			`STOP\\nOUT ${n}`,
			'stopOutput',
			{ output: n },
			{ bgcolor: 0x4a0d14 },
		)
	}

	const rec: string[] = []
	add(
		rec,
		'rec_toggle',
		'REC start / stop',
		'REC',
		'toggleRecording',
		{},
		{ feedbacks: [{ feedbackId: 'recording', options: {} }] },
	)
	add(rec, 'rec_start', 'REC start', 'REC\\nSTART', 'startRecording', {}, { bgcolor: 0x4a0d14 })
	add(rec, 'rec_stop', 'REC stop', 'REC\\nSTOP', 'stopRecording')
	section('output', 'Output and recording', [
		{ id: 'output', name: 'Output', presets: outp },
		{ id: 'outputs', name: 'Outputs (start / stop)', presets: outs },
		{ id: 'outputs_ss', name: 'Outputs (separate start and stop)', presets: outStartStop },
		{ id: 'rec', name: 'Recording', presets: rec },
	])

	self.setPresetDefinitions(sections, presets)
}
