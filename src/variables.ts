import type { ReplayState } from './api.js'
import type ModuleInstance from './main.js'

const VARIABLES = {
	timecode: 'Rewind timecode',
	camera: 'Camera shown in Rewind (1-10)',
	rewind_state: 'Rewind: live, playing or paused',
	speed: 'Speed in percent (Output while a playlist plays, else Rewind)',
	recording: 'REC: on or off',
	in_timecode: 'Pending IN timecode',
	out_timecode: 'Pending OUT timecode',
	clip_name: 'Selected clip: name',
	clip_index: 'Selected clip: number in its playlist',
	clip_count: 'Number of clips in its playlist',
	clip_camera: 'Selected clip: camera',
	clip_in: 'Selected clip: IN timecode',
	clip_out: 'Selected clip: OUT timecode',
	clip_duration: 'Selected clip: duration in seconds',
	target_playlist: 'Playlist new clips go to',
	output_mode: 'Output: mirror, playlist or hold',
	end_action: 'Output: after the last clip, LOOP, HOLD or EXIT',
	output_clip: 'Output: clip on air',
	output_clips: 'Output: clips in the queue',
	output_speed: 'Output: speed in percent',
	output_clip_remaining: 'Output: seconds left of the clip',
	tally: 'Output: camera on air (the clip’s during a playlist)',
	output_1_state: 'Output 1: off, connecting, live or error',
	output_2_state: 'Output 2: off, connecting, live or error',
	output_3_state: 'Output 3: off, connecting, live or error',
	output_4_state: 'Output 4: off, connecting, live or error',
}

export type VariablesSchema = Record<keyof typeof VARIABLES, string>

const each = <T>(value: (label: string) => T): Record<keyof VariablesSchema, T> =>
	Object.fromEntries(Object.entries(VARIABLES).map(([k, label]) => [k, value(label)])) as Record<
		keyof VariablesSchema,
		T
	>

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	self.setVariableDefinitions(each((name) => ({ name })))
}

const seconds = (ms: number | null | undefined): string => (ms == null ? '' : (Math.max(0, ms) / 1000).toFixed(1))
const percent = (speed: number): string => String(Math.round(speed * 100))

/** Every variable; all empty without a connection, so that nothing old is shown as current. */
export function VariableValues(s: ReplayState | undefined): VariablesSchema {
	if (!s) return each(() => '')
	const state = (id: number): string => s.outputs.find((o) => o.id === id)?.state ?? 'off'
	const onAir = s.output?.mode === 'playlist' ? s.output : null
	return {
		timecode: s.timecode,
		camera: String(s.rewind.camera),
		rewind_state: s.rewind.live ? 'live' : s.rewind.playing ? 'playing' : 'paused',
		speed: percent(onAir ? onAir.speed : s.rewind.speed),
		recording: s.recording ? 'on' : 'off',
		in_timecode: s.inOut.inTimecode ?? '',
		out_timecode: s.inOut.outTimecode ?? '',
		clip_name: s.clip?.name ?? '',
		clip_index: s.clip ? String(s.clip.index) : '',
		clip_count: s.clip ? String(s.clip.count) : '',
		clip_camera: s.clip ? String(s.clip.camera) : '',
		clip_in: s.clip?.inTimecode ?? '',
		clip_out: s.clip?.outTimecode ?? '',
		clip_duration: s.clip ? seconds(s.clip.durationMs) : '',
		target_playlist: s.targetPlaylist ?? '',
		output_mode: s.output?.mode ?? 'mirror',
		end_action: s.endAction.toUpperCase(),
		output_clip: onAir ? String(onAir.clip) : '',
		output_clips: onAir ? String(onAir.clips) : '',
		output_speed: s.output ? percent(s.output.speed) : '',
		output_clip_remaining: seconds(s.output?.clipRemainingMs),
		tally: String(s.tally.output),
		output_1_state: state(1),
		output_2_state: state(2),
		output_3_state: state(3),
		output_4_state: state(4),
	}
}
