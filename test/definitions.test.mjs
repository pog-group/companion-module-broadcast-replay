// The actions, feedbacks and presets agree with each other and with the app's API.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UpdateActions, apiCall } from '../dist/actions.js'
import { UpgradeScripts } from '../dist/upgrades.js'
import { UpdateFeedbacks } from '../dist/feedbacks.js'
import { UpdatePresets } from '../dist/presets.js'
import { VariableValues } from '../dist/variables.js'

const replay = (over = {}) => ({
	timecode: '01:02:03:04',
	rewind: { camera: 3, live: false, playing: true, speed: 0.5 },
	inOut: { in: null, out: null, inTimecode: null, outTimecode: null },
	clip: null,
	targetPlaylist: null,
	output: null,
	endAction: 'exit',
	recording: true,
	tally: { rewind: 3, output: 3 },
	outputs: [{ id: 2, state: 'live', error: null }],
	...over,
})

function capture(state) {
	const out = {}
	const self = {
		label: 'replay',
		state,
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
				assert.deepEqual(Object.keys(a.options).sort(), def.options.map((o) => o.id).sort(), `${id}: ${a.actionId}`)
			}
		for (const f of p.feedbacks) {
			const def = feedbacks[f.feedbackId]
			assert.ok(def, `${id}: unknown feedback ${f.feedbackId}`)
			assert.deepEqual(Object.keys(f.options).sort(), def.options.map((o) => o.id).sort(), `${id}: ${f.feedbackId}`)
			// Companion applies only the style in the preset, never the feedback's default one.
			assert.ok(f.style?.bgcolor !== undefined, `${id}: ${f.feedbackId} would not light up`)
		}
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

/** Options as Companion keeps them. */
const wrapped = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { isExpression: false, value }]))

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
				options: wrapped({ point: 'in', amount: 3, unit: 'ms', target: 'auto' }),
			},
			{ id: 'b', controlId: 'c', actionId: 'toggleOutput', options: wrapped({ output: 3 }) },
			{ id: 'c', controlId: 'c', actionId: 'replayMark', options: {} },
		],
	}
	const r = UpgradeScripts[0]({ currentConfig: {} }, props)
	assert.deepEqual(
		r.updatedActions.map((a) => [a.actionId, a.options]),
		[
			['replayMove', wrapped({ point: 'in', amount: 3, unit: 'ms', target: 'auto' })],
			['outputStream', wrapped({ output: 3, mode: 'toggle' })],
		],
	)
})

test('buttons converted by 0.2.0 and 0.3.0 are repaired, the others left alone', () => {
	const expression = { isExpression: true, value: '$(replay:camera)' }
	const props = {
		config: null,
		secrets: null,
		feedbacks: [],
		actions: [
			{
				id: 'a',
				controlId: 'c',
				actionId: 'replayCamera',
				options: { mode: 'select', camera: expression },
			},
			{ id: 'b', controlId: 'c', actionId: 'replayMark', options: wrapped({ kind: 'in' }) },
		],
	}
	const r = UpgradeScripts[1]({ currentConfig: {} }, props)
	assert.deepEqual(
		r.updatedActions.map((a) => [a.id, a.options]),
		[['a', { ...wrapped({ mode: 'select' }), camera: expression }]],
	)
})

test('numbers that an expression gives as text reach the app as numbers', () => {
	assert.deepEqual(apiCall('replayCamera', { mode: 'select', camera: '4' }).params, { camera: 4 })
	assert.deepEqual(apiCall('outputStream', { output: '2', mode: 'start' }).params, { output: 2 })
	assert.equal(apiCall('replayMark', { kind: 'inOut' }).params.ms, undefined)
})

test('feedbacks follow the state', () => {
	const { feedbacks } = capture(replay({ endAction: 'loop' }))
	const is = (id, options) => feedbacks[id].callback({ options })
	assert.deepEqual([is('camera', { camera: 3 }), is('camera', { camera: 4 })], [true, false])
	assert.deepEqual([is('rewindPlaying', {}), is('rewindLive', {}), is('recording', {})], [true, false, true])
	assert.deepEqual([is('speed', { percent: 50 }), is('endAction', { action: 'loop' })], [true, true])
	assert.deepEqual(
		[is('outputState', { output: 2, state: 'live' }), is('outputState', { output: 1, state: 'off' })],
		[true, true],
	)
	// Not connected: nothing is lit, whatever a button looks for.
	const off = capture(undefined).feedbacks
	for (const [id, f] of Object.entries(off)) {
		const options = Object.fromEntries(f.options.map((o) => [o.id, o.default]))
		assert.equal(f.callback({ options }), false, id)
	}
	assert.equal(off.endAction.callback({ options: { action: 'exit' } }), false)
	assert.equal(off.outputState.callback({ options: { output: 1, state: 'off' } }), false)
})

test('without a connection every variable is empty, none keeps an old value', () => {
	const none = VariableValues(undefined)
	assert.deepEqual(Object.keys(none).sort(), Object.keys(VariableValues(replay())).sort())
	assert.ok(Object.values(none).every((v) => v === ''))
})

test('variables are built from a state, with no clip and no output', () => {
	const v = VariableValues(replay())
	assert.deepEqual(
		[v.camera, v.rewind_state, v.speed, v.recording, v.clip_name, v.tally, v.output_1_state, v.output_2_state],
		['3', 'playing', '50', 'on', '', '3', 'off', 'live'],
	)
})
