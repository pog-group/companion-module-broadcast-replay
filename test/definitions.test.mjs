// The actions, feedbacks and presets agree with each other and with the app's API.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UpdateActions } from '../dist/actions.js'
import { UpdateFeedbacks } from '../dist/feedbacks.js'
import { UpdatePresets } from '../dist/presets.js'
import { VariableValues } from '../dist/variables.js'

function capture() {
	const out = {}
	const self = {
		label: 'replay',
		state: undefined,
		setActionDefinitions: (d) => (out.actions = d),
		setFeedbackDefinitions: (d) => (out.feedbacks = d),
		setPresetDefinitions: (structure, presets) => ((out.structure = structure), (out.presets = presets)),
	}
	UpdateActions(self)
	UpdateFeedbacks(self)
	UpdatePresets(self)
	return out
}

test('every preset points at an existing action and feedback, with known options', () => {
	const { actions, feedbacks, presets, structure } = capture()
	assert.ok(Object.keys(presets).length > 80)
	for (const [id, p] of Object.entries(presets)) {
		for (const step of p.steps)
			for (const a of step.down) {
				const def = actions[a.actionId]
				assert.ok(def, `${id}: unknown action ${a.actionId}`)
				for (const k of Object.keys(a.options))
					assert.ok(
						def.options.some((o) => o.id === k),
						`${id}: ${a.actionId} has no option ${k}`,
					)
			}
		for (const f of p.feedbacks) assert.ok(feedbacks[f.feedbackId], `${id}: unknown feedback ${f.feedbackId}`)
	}
	const listed = structure.flatMap((s) => s.definitions.flatMap((d) => d.presets))
	assert.deepEqual([...listed].sort(), Object.keys(presets).sort(), 'every preset is in a group, none twice')
})

test('the presets cover what was asked for', () => {
	const { presets } = capture()
	const has = (id) => assert.ok(presets[id], id)
	;[
		'mark_in',
		'mark_out',
		'adjust_in',
		'adjust_out',
		'nudge_in_10f',
		'nudge_in_-10f',
		'nudge_out_5f',
		'clip_prev',
		'clip_next',
		'rewind_playpause',
		'speed_25',
		'speed_50',
		'speed_75',
		'speed_100',
		'last_live_5000',
		'last_position_5000',
		'rec_toggle',
		'output_1_toggle',
		'output_4_start',
		'output_2_stop',
	].forEach(has)
})

test('the actions use the app’s command names (docs/API.md)', () => {
	const { actions } = capture()
	for (const name of [
		'nudgePoint',
		'adjustPoint',
		'selectPrevClip',
		'selectNextClip',
		'clipLast',
		'speed',
		'startOutput',
		'stopOutput',
		'nextClip',
		'prevClip',
		'startRecording',
	])
		assert.ok(actions[name], name)
})

test('variables are built from a state, with no clip and no output', () => {
	const v = VariableValues({
		timecode: '01:02:03:04',
		rewind: { camera: 3, live: false, playing: true, speed: 0.5 },
		inOut: { in: null, out: null, inTimecode: null, outTimecode: null },
		clip: null,
		targetPlaylist: null,
		output: null,
		recording: true,
		tally: { rewind: 3, output: 3 },
		outputs: [{ id: 2, state: 'live', error: null }],
	})
	assert.deepEqual(
		[v.camera, v.rewind_state, v.speed, v.recording, v.clip_name, v.output_1_state, v.output_2_state],
		['3', 'playing', '50', 'on', '', 'off', 'live'],
	)
})
