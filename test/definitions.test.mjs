// The actions, feedbacks and presets agree with each other and with the app's API.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UpdateActions, apiCall } from '../dist/actions.js'
import { UpgradeScripts } from '../dist/upgrades.js'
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
		'mark_cancel',
		'mark_in_live',
		'mark_inout_5000',
		'mark_inout_live_5000',
		'mark_inout_future_5000',
		'adjust_in',
		'adjust_out',
		'nudge_in_10f',
		'nudge_in_-10f',
		'nudge_out_5f',
		'clip_prev',
		'clip_next',
		'rewind_playpause',
		'speed_25',
		'speed_100',
		'last_live_5000',
		'play_all',
		'play_selected',
		'play_from_selected',
		'output_stop',
		'output_next',
		'exit_loop',
		'exit_hold',
		'exit_exit',
		'rec_toggle',
		'output_1_toggle',
	].forEach(has)
})

test('actions turn into the app’s API commands (docs/API.md)', () => {
	const call = (id, o, state) => apiCall(id, o, state)
	assert.deepEqual(call('replayMark', { kind: 'in' }), { command: 'markIn', params: {} })
	assert.deepEqual(call('replayMark', { kind: 'cancel' }), { command: 'clearInOut', params: {} })
	assert.deepEqual(call('replayMark', { kind: 'inOutFuture', ms: 2000 }), {
		command: 'markRange',
		params: { kind: 'inOutFuture', ms: 2000 },
	})
	assert.deepEqual(call('outputPlayClips', { scope: 'fromSelected' }), {
		command: 'playClips',
		params: { scope: 'fromSelected' },
	})
	assert.equal(call('outputControl', { action: 'stop' }).command, 'outputStop')
	assert.equal(call('outputControl', { action: 'next' }).command, 'nextClip')
	assert.deepEqual(call('outputExit', { action: 'hold' }), { command: 'setEndAction', params: { action: 'hold' } })
	assert.equal(call('outputExit', { action: 'cycle' }, { endAction: 'loop' }).params.action, 'hold')
	assert.equal(call('outputExit', { action: 'cycle' }, { endAction: 'exit' }).params.action, 'loop')
	assert.deepEqual(call('replayMove', { point: 'out', amount: -5, unit: 'ms', target: 'clip' }), {
		command: 'nudgePoint',
		params: { point: 'out', amount: -5, unit: 'ms', target: 'clip' },
	})
	assert.deepEqual(call('replaySpeed', { mode: 'set', percent: 150 }), { command: 'speed', params: { percent: 150 } })
	assert.equal(call('outputStream', { output: 2, mode: 'toggle' }, { outputs: [{ id: 2 }] }).command, 'stopOutput')
	assert.equal(call('recording', { mode: 'toggle' }, { recording: false }).command, 'startRecording')
})

test('old action ids are upgraded to the new ones', () => {
	const props = {
		config: null,
		secrets: null,
		feedbacks: [],
		actions: [
			{
				id: 'a',
				controlId: 'c',
				actionId: 'nudgePoint',
				options: { point: 'in', amount: 3, unit: 'ms', target: 'auto' },
			},
			{ id: 'b', controlId: 'c', actionId: 'toggleOutput', options: { output: 3 } },
			{ id: 'c', controlId: 'c', actionId: 'replayMark', options: {} },
		],
	}
	const r = UpgradeScripts[0]({ currentConfig: {} }, props)
	assert.deepEqual(
		r.updatedActions.map((a) => [a.actionId, a.options]),
		[
			['replayMove', { point: 'in', amount: 3, unit: 'ms', target: 'auto' }],
			['outputStream', { output: 3, mode: 'toggle' }],
		],
	)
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
