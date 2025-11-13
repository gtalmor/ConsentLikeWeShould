import { Link } from 'react-router-dom'
import { adminEnv } from '../api/client'

export function DocsView() {
  const swaggerUrl = `${adminEnv.apiBaseUrl}/docs`

  return (
    <div className="docs-page">
      <header className="page__header">
        <div>
          <p className="eyebrow">API explorer</p>
          <h1>Interactive docs</h1>
          <p>Authorize with your admin token or API key inside the Swagger UI to test endpoints.</p>
        </div>
        <div className="header-actions">
          <Link className="button-link ghost" to="/">
            ← Back to portal
          </Link>
        </div>
      </header>

      <section className="docs-panel docs-panel--full">
        <iframe
          title="Swagger UI"
          src={`${swaggerUrl}?embed=true`}
          allow="clipboard-write"
          loading="lazy"
        />
      </section>
    </div>
  )
}
