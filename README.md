## Consent Like We Should

Consent management platform with a Vite-powered admin cockpit and a Node/Express API backed by MongoDB.

### Project layout

- `frontend/` – Vite + React (TypeScript) admin cockpit for creating consents, versions, and API keys.
- `server/` – Express + TypeScript REST API that handles consent templates, versioning, API keys, and user consent state.
- MongoDB – run your existing Docker container with `admin:admin123` creds (DB name `consent-db`).

### Getting started

```bash
# 1. Ensure Mongo is running locally (admin/admin123, db=consent-db)

# 2. Configure the backend
cp server/.env.example server/.env
# edit ADMIN_TOKEN if needed

# 3. Configure the frontend admin token
cp frontend/.env.example frontend/.env
# set VITE_ADMIN_TOKEN to match server ADMIN_TOKEN

# 4. Install dependencies (runs once)
npm install

# 5. Run services (hot reload)
npm run dev             # Runs server + frontend with auto-reload
# or separately
# npm run dev:server
# npm run dev:frontend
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
| `PATCH /admin/consents/:id` | Update consent name/description | `x-admin-token` |
| `DELETE /admin/consents/:id` | Remove consent (no active versions/users) | `x-admin-token` |
| `POST /admin/consents/:id/versions` | Add localized draft version | `x-admin-token` |
| `PATCH /admin/consents/:id/versions/:versionId` | Update draft localizations/metadata | `x-admin-token` |
| `POST /admin/consents/:id/versions/:versionId/publish` | Activate a version | `x-admin-token` |
| `POST /admin/consents/:id/versions/:versionId/deactivate` | Move version back to draft and fallback | `x-admin-token` |
| `GET /api/consents/active` | Fetch active versions + localizations | `x-api-key` |
| `POST /api/consents/:id/versions/:versionId/respond` | Accept / decline (attributes only) on behalf of a user | `x-api-key` |
| `GET /api/users/:userId/consents/summary` | See outstanding docs & history | `x-api-key` |

### Frontend capabilities

- **Consent templates** – Create Document, Attribute, and Legal Binding records. Each template shows mandatory/immutable flags derived from the backend.
- **Localized versions** – Draft multiple locale rows per version (language + HTML), attach optional metadata JSON, and publish/deactivate versions with one click.
- **API key management** – Issue labeled keys, copy the plaintext once, and revoke compromised keys. Active vs revoked keys are separated for quicker audits.
- **Inline feedback** – Errors from the backend bubble up via dismissible toasts; missing admin tokens trigger a warning banner.
- **Hot reload** – `npm run dev` starts both the Express API (via ts-node-dev) and the Vite frontend with filesystem watch/reload.

### Next steps

1. Add an admin view for per-user consent summaries (proxying `/api/users/:id/consents/summary` with an API key).
2. Surface localized HTML previews / diffing before publishing a new version.
3. Introduce integration tests that exercise the publish/deactivate + user response flows end to end.
