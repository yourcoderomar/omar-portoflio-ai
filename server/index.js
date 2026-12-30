import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import OpenAI from 'openai'

const {
  OPENAI_API_KEY,
  OPENAI_MODEL = 'gpt-5.4-mini',
  PORT = 3001,
  ALLOWED_ORIGIN, // the site's address, when it is not served from the same host as this server
  TRUST_PROXY, // set to 1 when hosted behind one proxy, so visitors are told apart
} = process.env

if (!OPENAI_API_KEY) {
  console.error('OPENAI_API_KEY is missing. Add it to .env.local')
  process.exit(1)
}

const MAX_BODY = 64 * 1024
const MAX_CHARS = 1000
const HISTORY = 10
// ponytail: counters live in memory, so they reset on restart; use Redis if this runs on several instances
const PER_VISITOR = 20 // every 10 minutes
const PER_DAY = 500 // all visitors together, caps the bill

const openai = new OpenAI({ timeout: 30_000, maxRetries: 1 })
const instructions = readFileSync(new URL('./omar.md', import.meta.url), 'utf8')
const format = {
  type: 'json_schema',
  name: 'answer',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      show: { type: 'string', enum: ['none', 'projects', 'skills', 'experience', 'contact'] },
      text: { type: 'string' }, // must stay last: partialText() reads it while it is being written
    },
    required: ['show', 'text'],
    additionalProperties: false,
  },
}

const visitors = new Map()
let today = 0
setInterval(() => visitors.clear(), 10 * 60_000).unref()
setInterval(() => { today = 0 }, 24 * 60 * 60_000).unref()

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function limit(req) {
  const forwarded = TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').at(-1).trim()
  const ip = forwarded || req.socket.remoteAddress
  const count = (visitors.get(ip) ?? 0) + 1
  if (count > PER_VISITOR) throw new HttpError(429, "That's a lot of questions! Give me a few minutes.")
  if (today >= PER_DAY) throw new HttpError(429, "I've answered all I can today. Come back tomorrow!")
  visitors.set(ip, count)
  today++
}

async function readMessages(req) {
  // requiring JSON makes browsers check ALLOWED_ORIGIN before other sites can post here
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, 'That is too long.')
    chunks.push(chunk)
  }
  let messages
  try {
    messages = JSON.parse(Buffer.concat(chunks)).messages
  } catch {
    throw new HttpError(400, 'Invalid JSON.')
  }
  const valid = Array.isArray(messages) && messages.length > 0 && messages.at(-1)?.role === 'user' &&
    messages.every((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string' && m.content.trim())
  if (!valid) throw new HttpError(400, 'Invalid messages.')
  if (messages.at(-1).content.length > MAX_CHARS) throw new HttpError(400, `Keep it under ${MAX_CHARS} characters.`)
  return messages.slice(-HISTORY).map(({ role, content }) => ({ role, content: content.slice(0, MAX_CHARS * 2) }))
}

// The text so far in a half-written {"show":"…","text":"…, or undefined if it can't be read yet.
function partialText(json) {
  try {
    return JSON.parse(json + '"}').text
  } catch {
    return undefined // before the text starts, or in the middle of an escape such as \n
  }
}

// Replies with one JSON object per line: {"text"} pieces, then {"show"} to finish.
async function answer(req, res) {
  const input = await readMessages(req)
  limit(req)
  const left = new AbortController()
  res.on('close', () => left.abort()) // visitor gone: stop paying for the answer
  const events = await openai.responses.create({
    model: OPENAI_MODEL,
    instructions,
    input,
    text: { format },
    max_output_tokens: 2000,
    store: false,
    stream: true,
  }, { signal: AbortSignal.any([left.signal, AbortSignal.timeout(60_000)]) })

  let json = ''
  let sent = 0
  let completed = false
  const sendUpTo = (text) => {
    if (!(text?.length > sent)) return
    if (!res.headersSent) {
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
    }
    res.write(JSON.stringify({ text: text.slice(sent) }) + '\n')
    sent = text.length
  }
  for await (const event of events) {
    if (event.type === 'response.output_text.delta') {
      json += event.delta
      sendUpTo(partialText(json))
    } else if (event.type === 'response.completed') completed = true
  }
  if (!completed) throw new Error('OpenAI did not finish the answer')
  const { text, show } = JSON.parse(json) // throws on a refusal
  sendUpTo(text)
  res.end(JSON.stringify({ show }) + '\n')
}

const server = createServer(async (req, res) => {
  if (ALLOWED_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  }
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
  }
  if (req.method === 'OPTIONS') return res.writeHead(204).end()
  if (req.url !== '/api/ask' || req.method !== 'POST') return send(404, { error: 'Not found.' })
  try {
    await answer(req, res)
  } catch (error) {
    if (res.destroyed) return // the visitor left
    if (error instanceof HttpError) return send(error.status, { error: error.message })
    console.error(error.status ?? '', error.message) // details stay here, never sent to visitors
    if (res.headersSent) return res.end() // no {"show"} line tells the page it was cut off
    send(502, { error: "Sorry, I couldn't answer just now. Try again in a moment." })
  }
})

server.listen(PORT, () => console.log(`Agent server on http://localhost:${server.address().port}`))
