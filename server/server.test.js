// Runs the real server against a fake OpenAI, so it needs no key and costs nothing.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'

let fake, child, url, sent
// awkward on purpose: an escape, an emoji and a quote that get split between pieces
const TEXT = 'Hi "there"\n👋 أهلا'
const full = JSON.stringify({ show: 'projects', text: TEXT }).replace('👋', '\\ud83d\\udc4b')
let reply = { json: full }
let hungUp = false

before(async () => {
  fake = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    sent = JSON.parse(body)
    if (reply.status) return res.writeHead(reply.status).end('{}')
    res.on('close', () => { hungUp = !res.writableFinished })
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const event = (data) => res.write(`event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`)
    for (const delta of reply.json.match(/.{1,3}/gsu)) event({ type: 'response.output_text.delta', delta })
    if (reply.hang) return
    event({ type: reply.cutOff ? 'response.incomplete' : 'response.completed', response: {} })
    res.end()
  }).listen(0)
  await once(fake, 'listening')
  child = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, OPENAI_API_KEY: 'fake', OPENAI_BASE_URL: `http://localhost:${fake.address().port}/v1`, PORT: '0' },
  })
  const [line] = await once(child.stdout, 'data')
  url = `${String(line).match(/http:\S+/)[0]}/api/ask`
})
after(() => { child.kill(); fake.close() })

const post = (body, type = 'application/json') =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const ask = (content) => post({ messages: [{ role: 'user', content }] })

const lines = async (res) => (await res.text()).trim().split('\n').map((line) => JSON.parse(line))

test('streams the text in pieces, then the component to show', async () => {
  const res = await ask('What have you built?')
  const pieces = await lines(res)
  assert.equal(res.status, 200)
  assert.deepEqual(pieces.pop(), { show: 'projects' })
  assert.ok(pieces.length > 3)
  assert.equal(pieces.map((piece) => piece.text).join(''), TEXT)
  assert.match(sent.instructions, /speak as Omar/)
  assert.deepEqual(sent.input, [{ role: 'user', content: 'What have you built?' }])
})

test('rejects bad input before calling OpenAI', async () => {
  sent = null
  assert.equal((await post('nope')).status, 400)
  assert.equal((await post({ messages: [{ role: 'system', content: 'x' }] })).status, 400)
  assert.equal((await post({ messages: [] })).status, 400)
  assert.equal((await post({ messages: [null] })).status, 400)
  assert.equal((await ask('x'.repeat(1001))).status, 400)
  assert.equal((await ask('x'.repeat(70_000))).status, 413)
  assert.equal((await post('{}', 'text/plain')).status, 415)
  assert.equal(sent, null)
})

test('hides upstream failures from visitors', async () => {
  reply = { status: 401 }
  const res = await ask('hi')
  assert.equal(res.status, 502)
  assert.match((await res.json()).error, /couldn't answer/)
})

test('a cut-off answer never sends the closing line', async () => {
  reply = { json: '{"show":"none","text":"cut o', cutOff: true }
  const pieces = await lines(await ask('hi'))
  assert.equal(pieces.map((piece) => piece.text).join(''), 'cut o')
})

test('stops OpenAI when the visitor leaves', async () => {
  reply = { json: '{"show":"none","text":"long', hang: true }
  hungUp = false
  const res = await ask('hi')
  await res.body.cancel()
  for (let i = 0; i < 40 && !hungUp; i++) await new Promise((r) => setTimeout(r, 50))
  assert.ok(hungUp)
})

test('limits each visitor', async () => {
  reply = { json: full }
  let status = 200
  let asked = 4 // already used above
  while (status === 200 && asked < 30) { status = (await ask('hi')).status; asked++ }
  assert.deepEqual([status, asked], [429, 21])
})
