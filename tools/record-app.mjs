// Records what the tests compare the module with: the commands and the state of a running Broadcast Replay.
//   node tools/record-app.mjs <app version> <host> <port> <token>
// Writes test/app.json. It makes a clip in the open project: use an empty one.
import { writeFile } from 'node:fs/promises'

const [app, host, port, token] = process.argv.slice(2)
if (!token) throw new Error('usage: node tools/record-app.mjs <app version> <host> <port> <token>')
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
const get = async (path) => (await fetch(`http://${host}:${port}/api/v1/${path}`, { headers })).json()
const run = async (command, params = {}) =>
	fetch(`http://${host}:${port}/api/v1/command`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ command, ...params }),
	})

const list = await get('commands')
const commands = {}
for (const c of Array.isArray(list) ? list : list.commands) {
	commands[c.name] = {}
	for (const p of c.params) {
		commands[c.name][p.name] = { type: p.type, required: p.required }
		if (p.choices?.length) commands[c.name][p.name].choices = p.choices
	}
}

await run('clipLast', { from: 'live', ms: 5000 })
await run('selectNextClip')
if (commands.tagClip) await run('tagClip', { tag: 'Goal', state: 'on' })

/** The same for every recording: only a change of the API shows in a diff. */
const still = (v, key = '') => {
	if (Array.isArray(v)) return v.map((x) => still(x))
	if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, still(x, k)]))
	if (key === 'id' && typeof v === 'string') return 'id'
	if (typeof v === 'number' && v > 1e9) return 1e12
	if (typeof v === 'string') return v.replace(/\d\d:\d\d:\d\d(:\d\d)?/g, (t) => t.replace(/\d/g, '0'))
	return v
}
const state = still(await get('state'))
await writeFile(
	new URL('../test/app.json', import.meta.url),
	JSON.stringify({ app, commands, state }, null, '\t') + '\n',
)
console.log(
	`Broadcast Replay ${app}: ${Object.keys(commands).length} commands, clip ${JSON.stringify(state.clip ?? state.a?.clip)}`,
)
