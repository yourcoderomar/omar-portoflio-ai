const SKILLS = {
  Web: ['React', 'Next.js', 'TypeScript', 'Vue/Quasar', 'Node', 'Tailwind CSS', 'Three.js'],
  Data: ['PostgreSQL', 'Supabase', 'Pandas', 'Power BI'],
  DevOps: ['Docker', 'Git', 'GitHub Actions', 'Vercel'],
  Business: ['BPMN', 'UML', 'Odoo ERP'],
}

function Skills() {
  return (
    <dl className="answer answer-skills">
      {Object.entries(SKILLS).map(([group, names]) => (
        <div key={group}>
          <dt>{group}</dt>
          {names.map((name) => <dd key={name}>{name}</dd>)}
        </div>
      ))}
    </dl>
  )
}

export default Skills
