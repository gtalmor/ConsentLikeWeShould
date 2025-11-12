## Consent Like We Should

Consent management platform with a Vite-powered admin cockpit and a Node/Express API backed by MongoDB.

### Project layout

- `frontend/` – Vite + React (TypeScript) shell for the admin experience. Currently documents requirements while backend APIs are wired up.
- `server/` – Express + TypeScript REST API that handles consent templates, versioning, API keys, and user consent state.
- MongoDB – run your existing Docker container with `admin:admin123` creds (DB name `consent-db`).

### Getting started

```bash
# 1. Ensure Mongo is running locally (admin/admin123, db=consent-db)

# 2. Configure the backend
cp server/.env.example server/.env
# edit ADMIN_TOKEN if needed

# 3. Install dependencies (runs once)
npm install

# 4. Run services
npm run dev:server      # Express API on http://localhost:4000
npm run dev:frontend    # Vite dev server on http://localhost:5173
```

### Backend highlights

- **Admin auth**: `x-admin-token` header (value from `ADMIN_TOKEN`) protects management routes.
- **API keys**: create/revoke under `/admin/api-keys`; client APIs require `x-api-key`.
- **Consent types**:
  - `document`: mandatory, cannot be declined or revoked.
  - `attribute`: optional preference that can be toggled.
  - `legal_binding`: optional yet irreversible once accepted.
- **Version lifecycle**: draft → publish (activates, retires old) → deactivate (reverts to previous active or none).
- **User insights**: `/api/users/:userId/consents/summary` reports pending mandatory docs, optional prefs, and accepted/declined records.

### Key API routes

| Method & Path | Purpose | Auth |
| --- | --- | --- |
| `POST /admin/api-keys` | Generate hashed API key (response returns plaintext once) | `x-admin-token` |
| `GET /admin/api-keys` | List/review key usage | `x-admin-token` |
| `POST /admin/consents` | Create a consent template | `x-admin-token` |
| `POST /admin/consents/:id/versions` | Add localized draft version | `x-admin-token` |
| `POST /admin/consents/:id/versions/:versionId/publish` | Activate a version | `x-admin-token` |
| `POST /admin/consents/:id/versions/:versionId/deactivate` | Move version back to draft and fallback | `x-admin-token` |
| `GET /api/consents/active` | Fetch active versions + localizations | `x-api-key` |
| `POST /api/consents/:id/versions/:versionId/respond` | Accept / decline (attributes only) on behalf of a user | `x-api-key` |
| `GET /api/users/:userId/consents/summary` | See outstanding docs & history | `x-api-key` |

### Frontend status

The Vite shell documents scopes and future UI hooks. Once the backend endpoints stabilize we can replace the static copy with live components (consent catalog, draft editor, API key issuance, etc.).

### Next steps

1. Build UI forms that call the admin endpoints for consents and versions.
2. Add integration tests around version publication and user summary flows.
3. Expand summaries to include per-language metadata and audit exports.
