const JOBS = [
  { when: 'Mar – Oct 2026', role: 'Full-Stack Developer', where: 'BDC' },
  { when: 'Aug 2024 – Jan 2026', role: 'Content Creator, part-time', where: 'H Properties' },
  { when: 'Summers 2023, 2024', role: 'Data Analyst Trainee', where: 'Fugro' },
]

function Experience() {
  return (
    <ol className="answer answer-experience">
      {JOBS.map(({ when, role, where }) => (
        <li key={where}>
          <small>{when}</small>
          <b>{role}</b>
          <span>{where}</span>
        </li>
      ))}
    </ol>
  )
}

export default Experience
