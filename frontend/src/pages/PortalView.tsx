import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiKeyManager } from '../components/ApiKeyManager'
import { ConsentManager } from '../components/ConsentManager'
import { adminEnv } from '../api/client'

export function PortalView() {
  const [error, setError] = useState<string | null>(null)
  const [apiPanelOpen, setApiPanelOpen] = useState(false)

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">Consent Like We Should</p>
          <h1>Admin cockpit</h1>
          <p>
            Manage consent templates, localized versions, and machine API keys. All actions hit the
            live backend ({adminEnv.apiBaseUrl}).
          </p>
        </div>
        <div className="header-actions">
          <Link className="button-link ghost" to="/docs">
            API explorer
          </Link>
          <button onClick={() => setApiPanelOpen(true)}>API key management</button>
        </div>
      </header>

      {!adminEnv.hasAdminToken && (
        <div className="callout warning">
          <strong>Admin token missing</strong>
          <p>
            Create <code>frontend/.env</code> with <code>VITE_ADMIN_TOKEN</code> to authenticate admin
            calls.
          </p>
        </div>
      )}

      {error && (
        <div className="toast">
          <p>{error}</p>
          <button className="ghost" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      <section className="consent-section">
        <ConsentManager onError={setError} />
      </section>

      <aside className={`api-drawer ${apiPanelOpen ? 'open' : ''}`} aria-hidden={!apiPanelOpen}>
        <div className="drawer-header">
          <h2>API keys</h2>
          <button className="ghost" onClick={() => setApiPanelOpen(false)}>
            Close
          </button>
        </div>
        <ApiKeyManager onError={setError} />
      </aside>

      {apiPanelOpen && (
        <button
          className="drawer-overlay"
          onClick={() => setApiPanelOpen(false)}
          aria-label="Close API key panel"
        />
      )}
    </div>
  )
}
