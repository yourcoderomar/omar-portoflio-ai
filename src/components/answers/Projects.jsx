import SpotlightCard from '../reactbits/SpotlightCard.jsx'

const PROJECTS = [
  {
    name: 'R&M Industrial Solutions',
    text: 'A B2B platform in English and Arabic, with interactive 3D models and quote requests.',
    tech: 'Next.js, Three.js, Supabase',
    url: 'https://rm-bmu.com/',
  },
  {
    name: 'Back2Home',
    text: 'Uses face recognition to help reunite missing people with their families.',
    tech: 'Quasar, Supabase',
    url: 'https://back-to-home.vercel.app/',
  },
  {
    name: 'Student tracking system',
    text: 'Logs attendance and quiz grades, then sends summaries to students and parents.',
    tech: 'n8n, Google Sheets, Twilio, WhatsApp API',
  },
  {
    name: 'Infinity Travel',
    text: 'Group trips with live pricing and a 3-step booking flow. In development.',
    tech: 'React, Vite, Supabase',
  },
]

function Projects() {
  return (
    <div className="answer answer-projects">
      {PROJECTS.map(({ name, text, tech, url }) => (
        <SpotlightCard key={name} theme="light" spotlightColor="#5ba8e0" intensity={0.6}>
          <h2>{name}</h2>
          <p>{text}</p>
          <small>{tech}</small>
          {url && <a href={url} target="_blank" rel="noreferrer" aria-label={`Visit ${name}`}>Visit site ↗</a>}
        </SpotlightCard>
      ))}
    </div>
  )
}

export default Projects
