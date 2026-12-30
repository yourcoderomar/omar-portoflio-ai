import { Fragment, useEffect, useRef, useState } from 'react'
import Navbar from './Navbar.jsx'
import Contact from './answers/Contact.jsx'
import Experience from './answers/Experience.jsx'
import Projects from './answers/Projects.jsx'
import Skills from './answers/Skills.jsx'
import BlurText from './reactbits/BlurText.jsx'
import Orb from './reactbits/Orb.jsx'
import ShinyText from './reactbits/ShinyText.jsx'
import './Ask.css'

const ORB_COLORS = ['#2f6fb0', '#8ecbf0', '#0b1f33']
const SUGGESTIONS = ['What have you built?', 'What do you work with?', 'Where have you worked?', 'How can I reach you?']

// An answer is { text, show }. `show` names the component drawn under the text, if any.
const COMPONENTS = { projects: Projects, skills: Skills, experience: Experience, contact: Contact }

// Empty while developing (vite.config.js forwards /api); set it to the server's address when building.
const API = import.meta.env.VITE_API_URL ?? ''

// Calls onText with the text so far as it streams in, then returns the finished answer.
async function askOmar(messages, onText) {
  let text = ''
  try {
    const res = await fetch(`${API}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages
          .filter((message) => !message.failed)
          .slice(-10)
          .map(({ from, text }) => ({ role: from === 'you' ? 'user' : 'assistant', content: text })),
      }),
    })
    if (!res.ok) return { text: (await res.json()).error, failed: true }

    // one JSON object per line: {"text"} pieces, then {"show"} to finish
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) throw new Error('cut off')
      const lines = (buffer + value).split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        const piece = JSON.parse(line)
        if (piece.show) return { text, show: piece.show }
        text += piece.text
        onText(text)
      }
    }
  } catch {
    return {
      text: text ? `${text}…\n\nSorry, I got cut off. Try asking again.` : "Sorry, I can't be reached right now. Try again in a moment.",
      failed: true,
    }
  }
}

function Ask() {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const questionRef = useRef(null)
  const followRef = useRef(true)

  useEffect(() => {
    // latest question at the top, so a tall answer is read from its start
    // (the first one already is, right under the orb)
    if (followRef.current && messages.length > 2) questionRef.current?.scrollIntoView({ block: 'start' })
  }, [messages, busy])

  async function send(text) {
    const question = text.trim()
    if (!question || busy) return
    setDraft('')
    setBusy(true)
    const asked = [...messages, { from: 'you', text: question }]
    setMessages(asked)
    followRef.current = true
    const show = (answer) => setMessages([...asked, { from: 'omar', ...answer }])
    show(await askOmar(asked, (text) => show({ text })))
    setBusy(false)
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft)
    }
  }

  // once the visitor scrolls, stop moving the page under them
  const stopFollowing = () => { followRef.current = false }

  const started = messages.length > 0

  return (
    <div className={started ? 'ask started' : 'ask'}>
      <Navbar />

      {/* the orb is inside the scrolling area, so it leaves with the first messages */}
      <div className="ask-scroll" tabIndex={started ? 0 : undefined}
        onWheel={stopFollowing} onPointerDown={stopFollowing} onKeyDown={stopFollowing}>
        <div className="ask-orb">
          <Orb colors={ORB_COLORS} backgroundColor="#f4f8fb" glow={0.6} forceHoverState={busy} speed={busy ? 2.5 : 1} />
        </div>

        {started ? (
          <div className="ask-log" role="log" aria-label="Conversation" aria-busy={busy}>
            {messages.map(({ from, text, show }, i) => {
              const Answer = COMPONENTS[show]
              return (
                <Fragment key={i}>
                  <p ref={from === 'you' ? questionRef : null} className={from} dir="auto">{text}</p>
                  {Answer && <Answer />}
                </Fragment>
              )
            })}
            {busy && messages.at(-1).from === 'you' && <p><ShinyText text="Thinking…" color="#4d6277" shineColor="#a9d6f5" /></p>}
          </div>
        ) : (
          <div className="ask-intro">
            <div role="heading" aria-level={1}>
              <BlurText text="Hi, I'm Omar. Ask me anything." delay={70} distance={20} trigger="load" />
            </div>
            <div className="ask-suggestions">
              {SUGGESTIONS.map((text) => (
                <button key={text} type="button" onClick={() => send(text)}>{text}</button>
              ))}
            </div>
          </div>
        )}

      </div>

      <form onSubmit={(event) => { event.preventDefault(); send(draft) }}>
        <textarea
          rows={1}
          maxLength={1000}
          dir="auto"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask a question"
          aria-label="Your question"
        />
        <button type="submit" aria-label="Send" disabled={!draft.trim() || busy}>↑</button>
      </form>
      <small className="ask-note">An AI version of Omar. It can get things wrong.</small>
    </div>
  )
}

export default Ask
