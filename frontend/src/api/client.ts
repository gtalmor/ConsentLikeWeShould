import type {
  ApiKey,
  Consent,
  ConsentType,
  ConsentVersion,
  GeneratedApiKeyResponse,
  Localization,
} from '../types'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:4000'
const ADMIN_TOKEN = import.meta.env.VITE_ADMIN_TOKEN ?? ''

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
}

const ensureAdminToken = () => {
  if (!ADMIN_TOKEN) {
    throw new Error(
      'VITE_ADMIN_TOKEN is missing. Create frontend/.env with the admin token to use the management UI.'
    )
  }
}

const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  ensureAdminToken()

  const headers = new Headers(options.headers ?? {})
  headers.set('Accept', 'application/json')
  headers.set('x-admin-token', ADMIN_TOKEN)

  let body: BodyInit | undefined
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(options.body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body,
  })

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    try {
      const payload = await response.json()
      if (payload?.message) {
        message = payload.message
      }
    } catch {
      // swallow JSON parse issues
    }
    throw new Error(message)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const adminApi = {
  listConsents: () => request<Consent[]>('/admin/consents'),
  createConsent: (payload: { name: string; description?: string; type: ConsentType }) =>
    request<Consent>('/admin/consents', { method: 'POST', body: payload }),
  updateConsent: (id: string, payload: { name?: string; description?: string }) =>
    request<Consent>(`/admin/consents/${id}`, { method: 'PATCH', body: payload }),
  deleteConsent: (id: string) => request<Consent>(`/admin/consents/${id}`, { method: 'DELETE' }),
  listVersions: (consentId: string) =>
    request<ConsentVersion[]>(`/admin/consents/${consentId}/versions`),
  createVersion: (
    consentId: string,
    payload: { localizations: Localization[]; metadata?: Record<string, unknown> }
  ) => request<ConsentVersion>(`/admin/consents/${consentId}/versions`, { method: 'POST', body: payload }),
  updateVersion: (
    consentId: string,
    versionId: string,
    payload: { localizations: Localization[]; metadata?: Record<string, unknown> }
  ) =>
    request<ConsentVersion>(`/admin/consents/${consentId}/versions/${versionId}`, {
      method: 'PATCH',
      body: payload,
    }),
  publishVersion: (consentId: string, versionId: string) =>
    request<ConsentVersion>(`/admin/consents/${consentId}/versions/${versionId}/publish`, {
      method: 'POST',
    }),
  deactivateVersion: (consentId: string, versionId: string) =>
    request<{ deactivated: ConsentVersion; fallback?: ConsentVersion }>(
      `/admin/consents/${consentId}/versions/${versionId}/deactivate`,
      { method: 'POST' }
    ),
  listApiKeys: () => request<ApiKey[]>('/admin/api-keys'),
  createApiKey: (label: string) =>
    request<GeneratedApiKeyResponse>('/admin/api-keys', { method: 'POST', body: { label } }),
  revokeApiKey: (id: string) => request<ApiKey>(`/admin/api-keys/${id}/revoke`, { method: 'PATCH' }),
}

export const adminEnv = {
  apiBaseUrl: API_BASE_URL,
  hasAdminToken: Boolean(ADMIN_TOKEN),
}
