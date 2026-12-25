// The module against the API of the app it is for, as tools/record-app.mjs recorded it (app.json).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DEFS, apiCall, optionsOf } from '../dist/actions.js'
import { VariableValues } from '../dist/variables.js'

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const { app, commands, state } = json('./app.json')

test('the module has the number of the app it is for, everywhere', () => {
	assert.equal(json('../package.json').version, app)
	assert.equal(json('../companion/manifest.json').version, app)
	const help = readFileSync(new URL('../companion/HELP.md', import.meta.url), 'utf8')
	assert.ok(help.includes(`This is the module for Broadcast Replay **${app}**`), 'companion/HELP.md')
})

/** Every combination of an action's selectors. */
function* combinations(id) {
	let all = [{}]
	for (const f of optionsOf(id)) {
		const values = f.type === 'dropdown' ? f.choices.map((c) => c.id) : [f.default || (f.type === 'number' ? 1 : 'x')]
		all = all.flatMap((o) => values.map((value) => ({ ...o, [f.id]: value })))
	}
	yield* all
}

const used = new Set()
test('every action, whatever its options, is a command of the app with what it asks for', () => {
	const types = { integer: Number.isInteger, number: Number.isFinite, string: (v) => typeof v === 'string' }
	for (const id of Object.keys(DEFS)) {
		for (const options of combinations(id)) {
			const { command, params } = apiCall(id, options, state)
			const what = `${id} ${JSON.stringify(options)}: ${command} ${JSON.stringify(params)}`
			const known = commands[command]
			assert.ok(known, `${what}: not a command of the app`)
			used.add(command)
			for (const [name, value] of Object.entries(params)) {
				if (value === undefined) continue
				assert.ok(known[name], `${what}: no parameter ${name}`)
				assert.ok(types[known[name].type](value), `${what}: ${name} is not a ${known[name].type}`)
				if (known[name].choices) assert.ok(known[name].choices.includes(value), `${what}: ${name}`)
			}
			for (const [name, p] of Object.entries(known))
				if (p.required) assert.notEqual(params[name], undefined, `${what}: ${name} is missing`)
		}
	}
})

test('every command of the app has an action', () => {
	// The step of the app's own settings, and a toggle the module works out from the state.
	const without = ['nudgeStep', 'toggleOutput']
	assert.deepEqual(
		Object.keys(commands).filter((c) => !used.has(c)),
		without,
	)
})

test('every variable has a value from the app’s state', () => {
	assert.ok((state.a ?? state).clip, 'recorded with a clip')
	for (const [name, value] of Object.entries(VariableValues(state))) {
		assert.equal(typeof value, 'string', name)
		assert.doesNotMatch(value, /undefined|null|NaN/, name)
	}
})
