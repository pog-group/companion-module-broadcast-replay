import type {
	CompanionButtonStyleProps,
	CompanionPresetDefinitions,
	CompanionPresetSection,
	CompanionPresetFeedback,
	SomeCompanionActionInputField,
	SomeCompanionFeedbackInputField,
} from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import { optionsOf, type ActionIds } from './actions.js'
import { FeedbackDefinitions, type FeedbacksSchema } from './feedbacks.js'

type Presets = CompanionPresetDefinitions<ModuleSchema>
type Options = Record<string, string | number | boolean>
type Feedback = { feedbackId: keyof FeedbacksSchema; options: Options }
type Field = SomeCompanionActionInputField | SomeCompanionFeedbackInputField

/** Every option of an action or feedback: the given ones, the others at their default. */
const complete = (fields: Field[], given: Options): Options => ({
	...(Object.fromEntries(fields.flatMap((f) => ('default' in f ? [[f.id, f.default]] : []))) as Options),
	...given,
})

const WHITE = 0xffffff
const DARK = 0x202428

export function UpdatePresets(self: ModuleInstance): void {
	const v = (name: string): string => `$(${self.label}:${name})`
	const feedbacks = FeedbackDefinitions(self)
	const presets: Presets = {}
	const sections: CompanionPresetSection<ModuleSchema>[] = []

	/** One button: a press runs one action. */
	const add = (
		group: string[],
		id: string,
		name: string,
		text: string,
		actionId: ActionIds,
		options: Options = {},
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
			steps: [{ down: [{ actionId, options: complete(optionsOf(actionId), options) }], up: [] }],
			feedbacks: (opts.feedbacks ?? []).map(({ feedbackId, options }) => {
				const def = feedbacks[feedbackId]
				if (!def) throw new Error(`Unknown feedback ${feedbackId}`)
				// Companion does not fall back to the feedback's default style: without one the button never lights up.
				return { feedbackId, options: complete(def.options, options), style: def.defaultStyle }
			}) as CompanionPresetFeedback<FeedbacksSchema>[],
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

	// ── Channels ─────────────────────────────────────────────────────────────
	const modes: string[] = []
	for (const [mode, label] of [
		['AB', 'A|B'],
		['A', 'A'],
		['B', 'B'],
	] as const) {
		add(
			modes,
			`mode_${mode.toLowerCase()}`,
			`Control ${label}`,
			label,
			'replayChannels',
			{ mode },
			{ feedbacks: [{ feedbackId: 'mode', options: { mode } }] },
		)
	}
	const channelButtons = (ch: 'A' | 'B'): string[] => {
		const list: string[] = []
		const c = ch.toLowerCase()
		const on = { channel: ch }
		add(
			list,
			`${c}_live`,
			`${ch}: back to live`,
			`${ch}\\nLIVE`,
			'replayTransport',
			{ action: 'live', ...on },
			{ bgcolor: 0x4a0d14, feedbacks: [{ feedbackId: 'rewindLive', options: on }] },
		)
		add(
			list,
			`${c}_playpause`,
			`${ch}: Rewind play / pause`,
			`${ch}\\nPLAY\\nPAUSE`,
			'replayTransport',
			{ action: 'playPause', ...on },
			{ feedbacks: [{ feedbackId: 'rewindPlaying', options: on }] },
		)
		add(
			list,
			`${c}_playlist_play`,
			`${ch}: play the selected playlist`,
			`${ch} PLAY\\n${v(`${c}_target_playlist`)}`,
			'outputControl',
			{ action: 'play', ...on },
			{ size: '14', feedbacks: [{ feedbackId: 'outputPlaying', options: on }] },
		)
		add(
			list,
			`${c}_playlist_stop`,
			`${ch}: stop the playlist`,
			`${ch}\\nSTOP`,
			'outputControl',
			{ action: 'stop', ...on },
			{ bgcolor: 0x4a0d14 },
		)
		add(
			list,
			`${c}_info`,
			`${ch}: camera on air and state`,
			`${ch} CAM ${v(`${c}_tally`)}\\n${v(`${c}_timecode`)}`,
			'replayChannels',
			{ mode: ch },
			{ size: '14', feedbacks: [{ feedbackId: 'mode', options: { mode: ch } }] },
		)
		return list
	}
	const sources: string[] = []
	for (let n = 1; n <= 4; n++) {
		add(
			sources,
			`output_${n}_source`,
			`Output ${n}: swap A / B`,
			`OUT ${n}\\n${v(`output_${n}_source`)}`,
			'outputSource',
			{ output: n, source: 'toggle' },
		)
	}
	section('channels', 'Channels A and B', [
		{ id: 'modes', name: 'What is controlled', presets: modes },
		{ id: 'channel_a', name: 'Channel A', presets: channelButtons('A') },
		{ id: 'channel_b', name: 'Channel B', presets: channelButtons('B') },
		{ id: 'sources', name: 'What the outputs send', presets: sources },
	])

	// ── Rewind ───────────────────────────────────────────────────────────────
	const transport: string[] = []
	add(
		transport,
		'rewind_playpause',
		'Replay: Play / Pause',
		'PLAY\\nPAUSE',
		'replayTransport',
		{ action: 'playPause' },
		{ feedbacks: [{ feedbackId: 'rewindPlaying', options: {} }] },
	)
	add(
		transport,
		'rewind_live',
		'Replay: Back to Live',
		'LIVE',
		'replayTransport',
		{ action: 'live' },
		{ bgcolor: 0x4a0d14, feedbacks: [{ feedbackId: 'rewindLive', options: {} }] },
	)
	add(transport, 'rewind_back_frame', 'Replay: 1 frame back', '◀ 1f', 'replayTransport', { action: 'step', amount: -1 })
	add(transport, 'rewind_fwd_frame', 'Replay: 1 frame forward', '1f ▶', 'replayTransport', {
		action: 'step',
		amount: 1,
	})
	add(transport, 'rewind_back_10s', 'Replay: 10 s back', '◀◀ 10s', 'replayTransport', {
		action: 'seek',
		amount: -10_000,
	})
	add(transport, 'rewind_fwd_10s', 'Replay: 10 s forward', '10s ▶▶', 'replayTransport', {
		action: 'seek',
		amount: 10_000,
	})
	add(
		transport,
		'rewind_timecode',
		'Rewind timecode',
		`${v('timecode')}\\n${v('rewind_state')}`,
		'replayTransport',
		{ action: 'playPause' },
		{ size: '14' },
	)

	const speeds: string[] = []
	for (const pct of [25, 50, 75, 100]) {
		add(
			speeds,
			`speed_${pct}`,
			`Speed ${pct} %`,
			`${pct}%`,
			'replaySpeed',
			{ mode: 'set', percent: pct },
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
			'replayCamera',
			{ mode: 'select', camera: c },
			{ feedbacks: [{ feedbackId: 'camera', options: { camera: c } }] },
		)
	}
	add(cams, 'camera_prev', 'Previous camera', '◀ CAM', 'replayCamera', { mode: 'prev' })
	add(cams, 'camera_next', 'Next camera', 'CAM ▶', 'replayCamera', { mode: 'next' })
	section('rewind', 'Rewind', [
		{ id: 'transport', name: 'Transport', presets: transport },
		{ id: 'speed', name: 'Speed', presets: speeds },
		{ id: 'cameras', name: 'Cameras', presets: cams },
	])

	// ── Marks and events ─────────────────────────────────────────────────────
	const marks: string[] = []
	add(
		marks,
		'mark_in',
		'Mark In',
		`IN\\n${v('in_timecode')}`,
		'replayMark',
		{ kind: 'in' },
		{ size: '14', feedbacks: [{ feedbackId: 'hasIn', options: {} }] },
	)
	add(
		marks,
		'mark_out',
		'Mark Out',
		`OUT\\n${v('out_timecode')}`,
		'replayMark',
		{ kind: 'out' },
		{ size: '14', feedbacks: [{ feedbackId: 'hasOut', options: {} }] },
	)
	add(marks, 'mark_cancel', 'Cancel marks', 'CANCEL\\nIN/OUT', 'replayMark', { kind: 'cancel' })
	add(marks, 'mark_in_live', 'Mark In live', 'IN\\nLIVE', 'replayMark', { kind: 'inLive' })
	for (const ms of [3000, 5000, 10_000]) {
		const s = ms / 1000
		add(marks, `mark_inout_${ms}`, `Mark In-Out ${s} s`, `IN-OUT\\n−${s}s`, 'replayMark', { kind: 'inOut', ms })
		add(marks, `mark_inout_live_${ms}`, `Mark In-Out live ${s} s`, `IN-OUT\\nLIVE −${s}s`, 'replayMark', {
			kind: 'inOutLive',
			ms,
		})
		add(marks, `mark_inout_future_${ms}`, `Mark In-Out future ${s} s`, `IN-OUT\\n+${s}s`, 'replayMark', {
			kind: 'inOutFuture',
			ms,
		})
	}
	add(marks, 'goto_in', 'Go to In', 'GO TO\\nIN', 'replayEvent', { action: 'gotoIn' })
	add(marks, 'goto_out', 'Go to Out', 'GO TO\\nOUT', 'replayEvent', { action: 'gotoOut' })
	add(marks, 'create_clip', 'Create event', 'EVENT', 'replayEvent', { action: 'createClip' }, { bgcolor: 0x0b3d2a })

	const clipList: string[] = []
	add(clipList, 'clip_prev', 'Select previous event', '◀ EVENT', 'replaySelect', { direction: 'prev' })
	add(
		clipList,
		'clip_info',
		'Selected event',
		`${v('clip_index')}/${v('clip_count')}\\n${v('clip_name')}`,
		'replaySelect',
		{ direction: 'next' },
		{ size: '14', feedbacks: [{ feedbackId: 'clipSelected', options: {} }] },
	)
	add(clipList, 'clip_next', 'Select next event', 'EVENT ▶', 'replaySelect', { direction: 'next' })
	add(
		clipList,
		'adjust_in',
		'Set event In here',
		'SET IN\\nHERE',
		'replayAdjust',
		{ point: 'in' },
		{ bgcolor: 0x4a3a00 },
	)
	add(
		clipList,
		'adjust_out',
		'Set event Out here',
		'SET OUT\\nHERE',
		'replayAdjust',
		{ point: 'out' },
		{ bgcolor: 0x4a3a00 },
	)

	const nudgeIn: string[] = []
	const nudgeOut: string[] = []
	for (const [pt, list] of [
		['in', nudgeIn],
		['out', nudgeOut],
	] as const) {
		const P = pt.toUpperCase()
		for (const [n, unit] of [
			[-10, 'frames'],
			[-5, 'frames'],
			[-1, 'frames'],
			[1, 'frames'],
			[5, 'frames'],
			[10, 'frames'],
			[-100, 'ms'],
			[100, 'ms'],
		] as const) {
			const suffix = unit === 'frames' ? 'f' : 'ms'
			add(
				list,
				`nudge_${pt}_${n}${suffix}`,
				`Move ${P} ${n > 0 ? '+' : ''}${n} ${unit === 'frames' ? 'frames' : 'ms'}`,
				`${P}\\n${n > 0 ? '+' : ''}${n}${suffix}`,
				'replayMove',
				{ point: pt, amount: n, unit, target: 'auto' },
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
				`Event of the last ${ms / 1000} s of ${from === 'live' ? 'live' : 'the Rewind position'}`,
				`EVENT ${label}\\n−${ms / 1000}s`,
				'clipLast',
				{ from, ms },
				{ bgcolor: 0x0b3d2a },
			)
		}
	}
	for (const n of [1, 2, 3]) {
		add(quick, `quick_live_${n}`, `Quick event live ${n}`, `QUICK\\nLIVE ${n}`, 'quickClip', { id: `quickLive${n}` })
		add(quick, `quick_rewind_${n}`, `Quick event rewind ${n}`, `QUICK\\nREW ${n}`, 'quickClip', {
			id: `quickRewind${n}`,
		})
	}
	const tags: string[] = []
	for (let n = 1; n <= 9; n++) {
		add(
			tags,
			`tag_${n}`,
			`Tag ${n} of the project: put on / take off`,
			`TAG ${n}\\n${v(`tag_${n}`)}`,
			'clipTag',
			{ number: n },
			{ size: '14', feedbacks: [{ feedbackId: 'clipTagged', options: { number: n } }] },
		)
	}
	section('clips', 'Marks and events', [
		{ id: 'marks', name: 'Marks', presets: marks },
		{ id: 'clip_list', name: 'Select and adjust events', presets: clipList },
		{ id: 'nudge_in', name: 'Move In', presets: nudgeIn },
		{ id: 'nudge_out', name: 'Move Out', presets: nudgeOut },
		{ id: 'quick', name: 'Quick events', presets: quick },
		{ id: 'tags', name: 'Clip tags', presets: tags },
	])

	// ── Output, streams, REC ─────────────────────────────────────────────────
	const play: string[] = []
	const playing: Feedback = { feedbackId: 'outputPlaying', options: {} }
	add(play, 'play_all', 'Play all events', 'PLAY\\nALL', 'outputPlayClips', { scope: 'all' }, { feedbacks: [playing] })
	add(
		play,
		'play_selected',
		'Play the selected event only',
		'PLAY\\nSELECTED',
		'outputPlayClips',
		{ scope: 'selected' },
		{ feedbacks: [playing] },
	)
	add(
		play,
		'play_from_selected',
		'Play from the selected event and below',
		'PLAY FROM\\nSELECTED',
		'outputPlayClips',
		{ scope: 'fromSelected' },
		{ feedbacks: [playing] },
	)

	const control: string[] = []
	add(
		control,
		'output_play',
		'Playlist: play / resume',
		'PLAY',
		'outputControl',
		{ action: 'play' },
		{ feedbacks: [playing] },
	)
	add(
		control,
		'output_pause',
		'Playlist: pause / resume',
		'PAUSE',
		'outputControl',
		{ action: 'pause' },
		{ feedbacks: [{ feedbackId: 'outputPaused', options: {} }] },
	)
	add(
		control,
		'output_stop',
		'Playlist: stop (quit playing)',
		'STOP',
		'outputControl',
		{ action: 'stop' },
		{ bgcolor: 0x4a0d14 },
	)
	add(control, 'output_prev', 'Playlist: previous event', '◀ PREV', 'outputControl', { action: 'prev' })
	add(control, 'output_next', 'Playlist: next event', 'NEXT ▶', 'outputControl', { action: 'next' })
	add(
		control,
		'output_info',
		'Playlist: event on air',
		`${v('output_clip')}/${v('output_clips')}\\n${v('output_clip_remaining')}s`,
		'outputControl',
		{ action: 'pause' },
		{ size: '14', feedbacks: [playing] },
	)

	const exit: string[] = []
	for (const [mode, label] of [
		['loop', 'LOOP'],
		['hold', 'HOLD'],
		['exit', 'EXIT'],
	] as const) {
		add(
			exit,
			`exit_${mode}`,
			`After the last event: ${mode}`,
			`END:\\n${label}`,
			'outputExit',
			{ action: mode },
			{ feedbacks: [{ feedbackId: 'endAction', options: { action: mode } }] },
		)
	}
	add(
		exit,
		'exit_cycle',
		'After the last event: cycle',
		`END:\\n${v('end_action')}`,
		'outputExit',
		{ action: 'cycle' },
		{ size: '14' },
	)

	const outs: string[] = []
	for (let n = 1; n <= 4; n++) {
		add(
			outs,
			`output_${n}_toggle`,
			`Start / stop stream ${n}`,
			`OUT ${n}\\n${v(`output_${n}_state`)}`,
			'outputStream',
			{ output: n, mode: 'toggle' },
			{ size: '14', feedbacks: [{ feedbackId: 'outputState', options: { output: n, state: 'live' } }] },
		)
	}

	const rec: string[] = []
	add(
		rec,
		'rec_toggle',
		'REC start / stop',
		'REC',
		'recording',
		{ mode: 'toggle' },
		{ feedbacks: [{ feedbackId: 'recording', options: {} }] },
	)
	section('output', 'Playlist, outputs and recording', [
		{ id: 'play', name: 'Play events', presets: play },
		{ id: 'control', name: 'Playback control', presets: control },
		{ id: 'exit', name: 'End of playlist', presets: exit },
		{ id: 'outputs', name: 'Streams', presets: outs },
		{ id: 'rec', name: 'Recording', presets: rec },
	])

	self.setPresetDefinitions(sections, presets)
}
