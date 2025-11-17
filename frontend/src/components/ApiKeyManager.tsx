import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { adminApi } from '../api/client'
import type { ApiKey } from '../types'

type Props = {
  onError: (message: string) => void
}

export function ApiKeyManager({ onError }: Props) {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(false)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [issuedKey, setIssuedKey] = useState<string | null>(null)

  const loadKeys = useCallback(async () => {
    setLoading(true)
    try {
      const response = await adminApi.listApiKeys()
      setKeys(response)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Failed to load API keys')
    } finally {
      setLoading(false)
    }
  }, [onError])

  useEffect(() => {
    loadKeys()
  }, [loadKeys])

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!label.trim()) return
    setBusy(true)
    try {
      const response = await adminApi.createApiKey(label.trim())
      setIssuedKey(response.apiKey)
      setLabel('')
      await loadKeys()
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to create API key')
    } finally {
      setBusy(false)
    }
  }

  const handleRevoke = async (id: string) => {
    setBusy(true)
    try {
      await adminApi.revokeApiKey(id)
      await loadKeys()
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to revoke API key')
    } finally {
      setBusy(false)
    }
  }

  const activeKeys = useMemo(() => keys.filter((key) => !key.revokedAt), [keys])
  const revokedKeys = useMemo(() => keys.filter((key) => key.revokedAt), [keys])

  return (
    <div className="panel">
      <div className="panel__header">
        <div>
          <p className="eyebrow">API Keys</p>
          <h2>Machine access control</h2>
        </div>
      </div>

      <p className="panel__description">
        Generate API keys for services that call the public consent endpoints. Keys are hashed
        server-side; copy the plaintext key immediately.
      </p>

      <form className="form-grid" onSubmit={handleCreate}>
        <label>
          <span>Label</span>
          <input
            type="text"
            placeholder="e.g. billing-service"
            value={label}
            disabled={busy}
            onChange={(event) => setLabel(event.target.value)}
          />
        </label>
        <button type="submit" className="generate-key-btn" disabled={busy || !label.trim()}>
          Generate key
        </button>
      </form>

      {issuedKey && (
        <div className="callout">
          <strong>New key</strong>
          <code>{issuedKey}</code>
          <p>This value is shown once. Store it in your secrets manager.</p>
        </div>
      )}

      <div className="list-block">
        <div className="list-header">
          <h3>Active keys</h3>
        </div>
        {loading && keys.length === 0 ? (
          <p>Loading keys…</p>
        ) : activeKeys.length === 0 ? (
          <p>No active keys yet.</p>
        ) : (
          <ul>
            {activeKeys.map((key) => (
              <li key={key._id}>
                <div>
                  <strong>{key.label}</strong>
                  <p>
                    Prefix {key.prefix} · Created {new Date(key.createdAt).toLocaleString()}
                  </p>
                </div>
                <button disabled={busy} onClick={() => handleRevoke(key._id)}>
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {revokedKeys.length > 0 && (
        <div className="list-block secondary">
          <div className="list-header">
            <h3>Revoked keys</h3>
          </div>
          <ul>
            {revokedKeys.map((key) => (
              <li key={key._id}>
                <div>
                  <strong>{key.label}</strong>
                  <p>Revoked {new Date(key.revokedAt ?? '').toLocaleString()}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
