import './App.css'

const focusAreas = [
  {
    title: 'Consent Templates',
    bullets: [
      'Document (mandatory, irreversible)',
      'Attribute (preferences, mutable)',
      'Legal Binding (irreversible, optional)',
    ],
  },
  {
    title: 'Versioning & Drafts',
    bullets: [
      'Unlimited drafts with locale-specific HTML',
      'Publish, deactivate, and fallback safely',
      'Track pending signatures when versions change',
    ],
  },
  {
    title: 'API Access',
    bullets: [
      'Admin token for management',
      'API keys for runtime consent checks',
      'User-first summaries and signature endpoints',
    ],
  },
]

const upcoming = [
  'Connect UI widgets to live API once backend wiring is ready',
  'Add dashboard views for drafts vs active versions',
  'Expose lightweight SDK for product teams',
]

function App() {
  return (
    <div className="page">
      <header>
        <p className="eyebrow">Consent Like We Should</p>
        <h1>Admin cockpit (alpha)</h1>
        <p>
          This workspace will grow into the control center for generating consent
          templates, managing versions, and issuing API keys for downstream
          services. For now it documents the contract between the frontend and
          backend as we wire the stack together.
        </p>
      </header>

      <section className="grid">
        {focusAreas.map((area) => (
          <article key={area.title}>
            <h2>{area.title}</h2>
            <ul>
              {area.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="upcoming">
        <h2>Next hooks</h2>
        <ul>
          {upcoming.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <footer>
        <p>
          Backend base URL will default to <code>http://localhost:4000</code>.
          Once the API is booted you can start issuing admin calls and preview the
          consent catalog right here.
        </p>
      </footer>
    </div>
  )
}

export default App
