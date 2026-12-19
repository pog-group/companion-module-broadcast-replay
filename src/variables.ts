import type { ReplayState } from './api.js'
import type ModuleInstance from './main.js'

export type VariablesSchema = {
	timecode: string
	camera: string
	rewind_state: string
	speed: string
	recording: string
	in_timecode: string
	out_timecode: string
	clip_name: string
	clip_index: string
	clip_count: string
	clip_camera: string
	clip_in: string
	clip_out: string
	clip_duration: string
	target_playlist: string
	output_mode: string
	end_action: string
	output_clip: string
	output_clips: string
	output_speed: string
	output_clip_remaining: string
	output_1_state: string
	output_2_state: string
	output_3_state: string
	output_4_state: string
}

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	self.setVariableDefinitions({
		timecode: { name: 'Rewind timecode' },
		camera: { name: 'Camera shown in Rewind (1-10)' },
		rewind_state: { name: 'Rewind: live, playing or paused' },
		speed: { name: 'Speed in percent (Output while a playlist plays, else Rewind)' },
		recording: { name: 'REC: on or off' },
		in_timecode: { name: 'Pending IN timecode' },
		out_timecode: { name: 'Pending OUT timecode' },
		clip_name: { name: 'Selected clip: name' },
		clip_index: { name: 'Selected clip: number in its playlist' },
		clip_count: { name: 'Number of clips in its playlist' },
		clip_camera: { name: 'Selected clip: camera' },
		clip_in: { name: 'Selected clip: IN timecode' },
		clip_out: { name: 'Selected clip: OUT timecode' },
		clip_duration: { name: 'Selected clip: duration in seconds' },
		target_playlist: { name: 'Playlist new clips go to' },
		output_mode: { name: 'Output: mirror, playlist or hold' },
		end_action: { name: 'Output: after the last clip, LOOP, HOLD or EXIT' },
		output_clip: { name: 'Output: clip on air' },
		output_clips: { name: 'Output: clips in the queue' },
		output_speed: { name: 'Output: speed in percent' },
		output_clip_remaining: { name: 'Output: seconds left of the clip' },
		output_1_state: { name: 'Output 1: off, connecting, live or error' },
		output_2_state: { name: 'Output 2: off, connecting, live or error' },
		output_3_state: { name: 'Output 3: off, connecting, live or error' },
		output_4_state: { name: 'Output 4: off, connecting, live or error' },
	})
}

const seconds = (ms: number | null | undefined): string => (ms == null ? '' : (Math.max(0, ms) / 1000).toFixed(1))

export function VariableValues(s: ReplayState): VariablesSchema {
	const out = (id: number): string => s.outputs.find((o) => o.id === id)?.state ?? 'off'
	const activeSpeed = s.output && s.output.mode === 'playlist' ? s.output.speed : s.rewind.speed
	return {
		timecode: s.timecode,
		camera: String(s.rewind.camera),
		rewind_state: s.rewind.live ? 'live' : s.rewind.playing ? 'playing' : 'paused',
		speed: String(Math.round(activeSpeed * 100)),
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
		end_action: (s.endAction ?? 'exit').toUpperCase(),
		output_clip: s.output && s.output.mode === 'playlist' ? String(s.output.clip) : '',
		output_clips: s.output && s.output.mode === 'playlist' ? String(s.output.clips) : '',
		output_speed: s.output ? String(Math.round(s.output.speed * 100)) : '',
		output_clip_remaining: seconds(s.output?.clipRemainingMs),
		output_1_state: out(1),
		output_2_state: out(2),
		output_3_state: out(3),
		output_4_state: out(4),
	}
}
