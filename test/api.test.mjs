// The client against a mock Broadcast Replay server (HTTP + WebSocket).
import assert from 'node:assert/strict'
import http from 'node:http'
import { test } from 'node:test'
import { WebSocketServer } from 'ws'
import { ReplayClient } from '../dist/api.js'

const TOKEN = 'rpl_test'
const state = (camera) => ({
	type: 'state',
	timecode: '10:00:00:00',
	rewind: { camera, live: true, playing: false, speed: 1 },
	recording: false,
	outputs: [],
})

async function mock() {
	const commands = []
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
			ws.send(JSON.stringify(state(1)))
			ws.on('message', (m) => {
				if (JSON.parse(String(m)).type === 'ping') ws.send('{"type":"pong"}')
			})
			ws.on('close', () => sockets.delete(ws))
		})
	})
	await new Promise((r) => server.listen(0, '127.0.0.1', r))
	return {
		port: server.address().port,
		commands,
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
	await wait(() => states.at(-1).rewind.camera === 4)
	assert.deepEqual(await c.command('nudgePoint', { point: 'in', amount: 10, unit: 'frames' }), { ok: true })
	assert.deepEqual(m.commands.at(-1), { command: 'nudgePoint', point: 'in', amount: 10, unit: 'frames' })
	const bad = await c.command('nope')
	assert.equal(bad.ok, false)
	assert.equal(bad.error, 'unknown command')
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
