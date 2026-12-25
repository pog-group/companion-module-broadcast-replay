// The client against a mock Broadcast Replay server (HTTP + WebSocket).
import assert from 'node:assert/strict'
import http from 'node:http'
import { test } from 'node:test'
import { WebSocketServer } from 'ws'
import { ReplayClient } from '../dist/api.js'

const TOKEN = 'rpl_test'
const state = (camera) => ({
	type: 'state',
	mode: 'AB',
	selected: 'A',
	a: { timecode: '10:00:00:00', camera, live: true, playing: false, speed: 1 },
	b: { timecode: '10:00:00:00', camera, live: true, playing: false, speed: 1 },
	recording: false,
	outputs: [],
})

async function mock() {
	const commands = []
	const wsCommands = []
	const sockets = new Set()
	const server = http.createServer((req, res) => {
		const authed = req.headers.authorization === `Bearer ${TOKEN}`
		const send = (code, body) => {
			res.writeHead(code, { 'Content-Type': 'application/json' })
			res.end(JSON.stringify(body))
		}
		if (!authed) return send(401, { ok: false, error: 'bad token' })
		if (req.method === 'GET' && req.url === '/api/v1/state') return send(200, state(1))
		if (req.method === 'POST' && req.url === '/api/v1/command') {
			let b = ''
			req.on('data', (d) => (b += d))
			req.on('end', () => {
				const body = JSON.parse(b)
				commands.push(body)
				if (body.command === 'nope') return send(400, { ok: false, error: 'unknown command' })
				send(200, { ok: true })
			})
			return
		}
		send(404, {})
	})
	const wss = new WebSocketServer({ noServer: true })
	server.on('upgrade', (req, socket, head) => {
		if (req.headers.authorization !== `Bearer ${TOKEN}`) return socket.destroy()
		wss.handleUpgrade(req, socket, head, (ws) => {
			sockets.add(ws)
			ws.send(JSON.stringify({ type: 'hello', code: 'CODE1' }))
			ws.send(JSON.stringify(state(1)))
			ws.on('message', (m) => {
				const msg = JSON.parse(String(m))
				if (msg.type === 'ping') return ws.send('{"type":"pong"}')
				// Commands over the socket must carry the session code.
				if (msg.code !== 'CODE1') {
					ws.send(JSON.stringify({ type: 'reply', id: msg.id, ok: false, status: 401, error: 'session expired' }))
					return ws.close()
				}
				wsCommands.push(msg)
				ws.send(
					JSON.stringify({
						type: 'reply',
						id: msg.id,
						ok: msg.command !== 'nope',
						status: msg.command !== 'nope' ? 200 : 400,
						error: msg.command === 'nope' ? 'unknown command' : undefined,
					}),
				)
			})
			ws.on('close', () => sockets.delete(ws))
		})
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	return {
		port: server.address().port,
		commands,
		wsCommands,
		sockets: () => [...sockets],
		push: (s) => sockets.forEach((ws) => ws.send(JSON.stringify(s))),
		close: () => {
			sockets.forEach((ws) => ws.terminate())
			server.close()
		},
	}
}

const wait = async (cond, ms = 4000) => {
	const end = Date.now() + ms
	while (!cond()) {
		if (Date.now() > end) throw new Error('timeout')
		await new Promise((r) => setTimeout(r, 20))
	}
}

function client(port, token) {
	const states = []
	const statuses = []
	const c = new ReplayClient({
		host: '127.0.0.1',
		port,
		token,
		log: () => {},
		onState: (s) => states.push(s),
		onStatus: (s) => statuses.push(s),
	})
	return { c, states, statuses }
}

test('connects, receives pushed state and runs commands', async () => {
	const m = await mock()
	const { c, states, statuses } = client(m.port, TOKEN)
	c.start()
	await wait(() => statuses.includes('ok') && states.length > 0)
	m.push(state(4))
	await wait(() => states.at(-1).a.camera === 4)
	const done = await c.command('nudgePoint', { point: 'in', amount: 10, unit: 'frames' })
	assert.equal(done.ok, true)
	// Sent over the WebSocket with the session code, not over HTTP.
	assert.equal(m.commands.length, 0)
	assert.equal(m.wsCommands.at(-1).code, 'CODE1')
	assert.deepEqual(
		{ ...m.wsCommands.at(-1), id: 0 },
		{ point: 'in', amount: 10, unit: 'frames', command: 'nudgePoint', id: 0, code: 'CODE1' },
	)
	// A command with an id of its own keeps it (the WebSocket's `id` is the message's number).
	assert.equal((await c.command('quickClip', { id: 'quickLive1' })).ok, true)
	assert.deepEqual(m.commands, [{ command: 'quickClip', id: 'quickLive1' }])
	const bad = await c.command('nope')
	assert.equal(bad.ok, false)
	assert.equal(bad.error, 'unknown command')
	c.stop()
	m.close()
})

test('without a connection, commands go over HTTP with the token', async () => {
	const m = await mock()
	const { c } = client(m.port, TOKEN)
	assert.equal((await c.command('live')).ok, true)
	assert.equal(m.commands.at(-1).command, 'live')
	m.close()
})

test('an ended session (401) makes the client connect again', async () => {
	const m = await mock()
	const { c, statuses } = client(m.port, TOKEN)
	c.start()
	await wait(() => statuses.includes('ok'))
	const before = statuses.filter((s) => s === 'connecting').length
	m.sockets().forEach((ws) => ws.send(JSON.stringify({ type: 'hello', code: 'OLD' })))
	await new Promise((r) => setTimeout(r, 100))
	const r = await c.command('live')
	assert.equal(r.ok, false)
	await wait(() => statuses.filter((s) => s === 'connecting').length > before)
	await wait(() => statuses.at(-1) === 'ok')
	c.stop()
	m.close()
})

test('a wrong token is reported as an authentication failure', async () => {
	const m = await mock()
	const { c, statuses } = client(m.port, 'wrong')
	c.start()
	await wait(() => statuses.includes('auth'))
	assert.ok(!statuses.includes('ok'))
	c.stop()
	m.close()
})

test('an unreachable server is reported as down and connects when it comes up', async () => {
	const probe = await mock()
	const port = probe.port
	probe.close()
	const { c, statuses } = client(port, TOKEN)
	c.start()
	await wait(() => statuses.includes('down'))
	const revived = http.createServer((req, res) => {
		res.writeHead(200, { 'Content-Type': 'application/json' })
		res.end(JSON.stringify(state(1)))
	})
	const wss = new WebSocketServer({ server: revived })
	wss.on('connection', (ws) => ws.send(JSON.stringify(state(2))))
	await new Promise((r) => revived.listen(port, '127.0.0.1', r))
	await wait(() => statuses.includes('ok'), 8000)
	c.stop()
	wss.clients.forEach((w) => w.terminate())
	revived.close()
})

test('an app without channels (before 0.13.0) is reported, not used', async () => {
	const old = http.createServer((req, res) => {
		res.writeHead(200, { 'Content-Type': 'application/json' })
		res.end(JSON.stringify({ timecode: '10:00:00:00', rewind: { camera: 1 } }))
	})
	await new Promise((r) => old.listen(0, '127.0.0.1', r))
	const { c, states, statuses } = client(old.address().port, TOKEN)
	c.start()
	await wait(() => statuses.includes('version'))
	assert.ok(!statuses.includes('ok'))
	assert.equal(states.length, 0)
	c.stop()
	old.close()
})
