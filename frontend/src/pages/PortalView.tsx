import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FaClipboardList, FaKey, FaBook, FaBars, FaArrowLeft } from 'react-icons/fa'
import { ApiKeyManager } from '../components/ApiKeyManager'
import { ConsentManager } from '../components/ConsentManager'
import { adminEnv } from '../api/client'

export function PortalView() {
  const [error, setError] = useState<string | null>(null)
  const [apiPanelOpen, setApiPanelOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [submenuOpen, setSubmenuOpen] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<string>("consents");

  return (
    <div className={`portal-layout ${sidebarCollapsed ? 'collapsed' : ''}`}>
      
      {/* HEADER */}
      <header className="portal-header">
        <button
          className="header-sidebar-toggle"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        >
          {sidebarCollapsed ? <FaBars /> : <FaArrowLeft />}
        </button>
        <div className="header-content">
          <h1>Consent Management Portal</h1>
          <p>Manage consent templates, localized versions, and machine API keys.</p>
        </div>
      </header>

      {/* SIDEBAR */}
<aside className={`portal-sidebar ${sidebarCollapsed ? "collapsed" : ""}`}>
  
  {/* TOP MENU */}
  <nav className="sidebar-menu top-menu">
    {/* CONSENTS (WITH SUBMENU) */}
    <button
      className={`sidebar-toggle-btn ${activeItem === "consents" ? "active" : ""}`}
      onClick={() => {
        if (sidebarCollapsed) setSidebarCollapsed(false);
        setSubmenuOpen((prev) => (prev === "consents" ? null : "consents"));
        setActiveItem("consents");
      }}
      data-tooltip="Consents"
    >
      <FaClipboardList className="sidebar-icon" />
      {!sidebarCollapsed && "Consents"}
    </button>

    {/* SUBMENU */}
    <div
      className={`submenu ${submenuOpen === "consents" ? "open" : ""}`}
    >
      <button className="submenu-item">Documents</button>
      <button className="submenu-item">Attributes</button>
      <button className="submenu-item">Legal Binding</button>
    </div>
  </nav>

  {/* BOTTOM MENU */}
  <nav className="sidebar-menu bottom-menu">
    <button
      className={`sidebar-toggle-btn ${activeItem === "api" ? "active" : ""}`}
      onClick={() => {
        if (sidebarCollapsed) setSidebarCollapsed(false);
        setActiveItem("api");
        setApiPanelOpen(true);
      }}
      data-tooltip="API Keys"
    >
      <FaKey className="sidebar-icon" />
      {!sidebarCollapsed && "API Keys"}
    </button>

    <Link
      className={`sidebar-toggle-btn ${activeItem === "explorer" ? "active" : ""}`}
      to="/docs"
      onClick={() => {
        if (sidebarCollapsed) setSidebarCollapsed(false);
        setActiveItem("explorer");
      }}
      data-tooltip="API Explorer"
    >
      <FaBook className="sidebar-icon" />
      {!sidebarCollapsed && "API Explorer"}
    </Link>
  </nav>
</aside>

      {/* MAIN CONTENT */}
      <div className="portal-page">
        {!adminEnv.hasAdminToken && (
          <div className="callout warning">
            <strong>Admin token missing</strong>
            <p>
              Create <code>frontend/.env</code> with
              <code>VITE_ADMIN_TOKEN</code>.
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
        <main className="consent-section">
          <ConsentManager onError={setError} />
        </main>
      </div>

      {/* SLIDE-OUT DRAWER */}
      <aside className={`api-drawer ${apiPanelOpen ? 'open' : ''}`}>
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
          aria-label="Close panel"
        />
      )}
    </div>
  )
}