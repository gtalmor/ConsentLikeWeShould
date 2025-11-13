import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { adminApi } from '../api/client'
import {
  CONSENT_STATUS_BADGES,
  CONSENT_TYPE_LABELS,
  CONSENT_TYPES,
} from '../types'
import type { Consent, ConsentType, ConsentVersion, Localization } from '../types'

type Props = {
  onError: (message: string) => void
}

type LocalizationDraft = Localization & { id: string }

const createLocalizationDraft = (
  language = '',
  html = '',
  label = '',
  description = ''
): LocalizationDraft => ({
  id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  language,
  html,
  label,
  description,
})

const normalizeStatus = (status: ConsentVersion['status']): ConsentVersion['status'] => {
  const value = status?.toString().toLowerCase()
  if (value === 'active' || value === 'inactive' || value === 'draft') {
    return value
  }
  return 'draft'
}

const sanitizeName = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')

export function ConsentManager({ onError }: Props) {
  const [consents, setConsents] = useState<Consent[]>([])
  const [selectedConsentId, setSelectedConsentId] = useState<string | null>(null)
  const [versionsByConsent, setVersionsByConsent] = useState<Record<string, ConsentVersion[]>>({})
  const [loadingConsents, setLoadingConsents] = useState(false)
  const [creatingConsent, setCreatingConsent] = useState(false)
  const [creatingVersion, setCreatingVersion] = useState(false)
  const [loadingVersionsFor, setLoadingVersionsFor] = useState<string | null>(null)
  const [activeType, setActiveType] = useState<ConsentType>('document')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showVersionForm, setShowVersionForm] = useState(false)
  const [editingVersionId, setEditingVersionId] = useState<string | null>(null)
  const [showPreviewPane, setShowPreviewPane] = useState(false)

  const [showEditDetails, setShowEditDetails] = useState(false)
  const [editDetailsForm, setEditDetailsForm] = useState({ name: '', description: '' })
  const [detailsBusy, setDetailsBusy] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [expandedVersions, setExpandedVersions] = useState<Record<string, boolean>>({})
  const [expandedLocales, setExpandedLocales] = useState<Record<string, boolean>>({})
  const [showClonePrompt, setShowClonePrompt] = useState(false)
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<string | null>(null)

  const [consentForm, setConsentForm] = useState({
    name: '',
    description: '',
    type: 'document' as ConsentType,
  })
  const [consentFormError, setConsentFormError] = useState<string | null>(null)

  const [localizations, setLocalizations] = useState<LocalizationDraft[]>([
    createLocalizationDraft('en'),
  ])
  const [activeLocaleId, setActiveLocaleId] = useState<string | null>(null)
  const originalLocalizationsRef = useRef<LocalizationDraft[]>([])

  const syncOriginalLocalizations = (entries: LocalizationDraft[]) => {
    originalLocalizationsRef.current = entries.map((loc) => ({ ...loc }))
  }

  const hydrateLocalizationDrafts = (
    source?: Localization[],
    options?: { focusFirst?: boolean }
  ) => {
    const base = source && source.length
      ? source.map((loc) =>
          createLocalizationDraft(
            loc.language ?? '',
            loc.html ?? '',
            loc.label ?? '',
            loc.description ?? ''
          )
        )
      : [createLocalizationDraft('en')]
    setLocalizations(base)
    syncOriginalLocalizations(base)
    setExpandedLocales({})
    setActiveLocaleId(options?.focusFirst ? base[0]?.id ?? null : null)
  }

  const selectedConsent = useMemo(
    () => consents.find((consent) => consent._id === selectedConsentId) ?? null,
    [consents, selectedConsentId]
  )
  const isAttributeType = selectedConsent?.type === 'attribute'
  const setPreviewVisibility = (visible: boolean) => {
    setShowPreviewPane(visible && !isAttributeType)
  }

  const loadConsents = useCallback(async (preferredId?: string) => {
    setLoadingConsents(true)
    try {
      const response = await adminApi.listConsents()
      setConsents(response)
      setSelectedConsentId((current) => {
        if (preferredId && response.some((consent) => consent._id === preferredId)) {
          return preferredId
        }
        if (current && response.some((consent) => consent._id === current)) {
          return current
        }
        const firstOfType = response.find((consent) => consent.type === activeType)
        return firstOfType?._id ?? response[0]?._id ?? null
      })
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Failed to load consents')
    } finally {
      setLoadingConsents(false)
    }
  }, [onError, activeType])

  const loadVersions = useCallback(
    async (consentId: string) => {
      setLoadingVersionsFor(consentId)
      try {
        const response = await adminApi.listVersions(consentId)
        setVersionsByConsent((prev) => ({ ...prev, [consentId]: response }))
      } catch (error) {
        onError(error instanceof Error ? error.message : 'Failed to load versions')
      } finally {
        setLoadingVersionsFor(null)
      }
    },
    [onError]
  )

  useEffect(() => {
    loadConsents()
  }, [loadConsents])

  useEffect(() => {
    if (selectedConsentId && !versionsByConsent[selectedConsentId]) {
      void loadVersions(selectedConsentId)
    }
  }, [loadVersions, selectedConsentId, versionsByConsent])

  useEffect(() => {
    setSelectedConsentId((current) => {
      const selected = consents.find((consent) => consent._id === current)
      if (selected && selected.type === activeType) {
        return current
      }
      const firstOfType = consents.find((consent) => consent.type === activeType)
      return firstOfType?._id ?? null
    })
    setShowCreateForm(false)
  }, [activeType, consents])

  useEffect(() => {
    setShowVersionForm(false)
    hydrateLocalizationDrafts()
    setEditingVersionId(null)
    setShowPreviewPane(false)
    setShowEditDetails(false)
    setShowDeleteConfirm(false)
    setDeleteConfirmation('')
    setShowClonePrompt(false)
    setConfirmDeactivateId(null)
    if (selectedConsent) {
      setEditDetailsForm({
        name: selectedConsent.name,
        description: selectedConsent.description ?? '',
      })
    }
  }, [selectedConsentId, selectedConsent])

  useEffect(() => {
    if (!selectedConsent?.canDelete) {
      setShowDeleteConfirm(false)
      setDeleteConfirmation('')
    }
  }, [selectedConsent?.canDelete])

  useEffect(() => {
    const handlePointerDown = () => setConfirmDeactivateId(null)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [])

  useEffect(() => {
    if (activeLocaleId && !localizations.some((loc) => loc.id === activeLocaleId)) {
      setActiveLocaleId(null)
    }
  }, [activeLocaleId, localizations])

  useEffect(() => {
    if (!activeLocaleId) {
      setPreviewVisibility(false)
    }
  }, [activeLocaleId])

  useEffect(() => {
    if (isAttributeType) {
      setPreviewVisibility(false)
    }
  }, [isAttributeType])

  const detailsChanged = useMemo(() => {
    if (!selectedConsent) return false
    const canRename = selectedConsent.canDelete ?? true
    const nameChanged = canRename && editDetailsForm.name.trim() !== selectedConsent.name
    const descriptionChanged =
      (editDetailsForm.description ?? '').trim() !== (selectedConsent.description ?? '')
    return nameChanged || descriptionChanged
  }, [editDetailsForm, selectedConsent])

  const validateConsentName = (name: string, type: ConsentType, excludeId?: string) => {
    const normalized = sanitizeName(name)
    const bucket = typeNames.get(type)
    if (!bucket) return null
    if (normalized && bucket.has(normalized)) {
      const conflict = consents.find(
        (consent) =>
          consent.type === type &&
          sanitizeName(consent.name) === normalized &&
          consent._id !== excludeId
      )
      if (conflict) {
        return `A ${CONSENT_TYPE_LABELS[type].toLowerCase()} with this name already exists`
      }
    }
    return null
  }

  const handleConsentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nameError = validateConsentName(consentForm.name, consentForm.type)
    if (nameError) {
      setConsentFormError(nameError)
      return
    }
    setConsentFormError(null)
    setCreatingConsent(true)
    try {
      const created = await adminApi.createConsent({
        name: consentForm.name.trim(),
        description: consentForm.description.trim() || undefined,
        type: consentForm.type,
      })
      setShowCreateForm(false)
      setConsentForm({ name: '', description: '', type: activeType })
      await loadConsents(created._id)
      setActiveType(created.type)
      setSelectedConsentId(created._id)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to create consent')
    } finally {
      setCreatingConsent(false)
    }
  }

  const openCreateForm = () => {
    setConsentForm({ name: '', description: '', type: activeType })
    setConsentFormError(null)
    setShowCreateForm(true)
  }

  const cancelCreateForm = () => {
    setShowCreateForm(false)
    setConsentForm({ name: '', description: '', type: activeType })
    setConsentFormError(null)
  }

  const handleAddLocalization = () => {
    if (activeLocaleId) return
    const entry = createLocalizationDraft()
    setLocalizations((prev) => [...prev, entry])
    setActiveLocaleId(entry.id)
    setPreviewVisibility(true)
  }

  const handleLocalizationChange = (
    id: string,
    field: keyof LocalizationDraft,
    value: string
  ) => {
    setLocalizations((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry))
    )
  }

  const handleRemoveLocalization = (id: string) => {
    setLocalizations((prev) => {
      if (prev.length === 1) {
        return prev
      }
      const next = prev.filter((entry) => entry.id !== id)
      syncOriginalLocalizations(next)
      return next
    })
    setActiveLocaleId((current) => (current === id ? null : current))
  }

  const setEditingLocale = (id: string) => {
    setActiveLocaleId(id)
    setPreviewVisibility(true)
  }

  const handleCancelActiveLocaleEdit = () => {
    if (!activeLocaleId) return
    setLocalizations((prev) => {
      const original =
        originalLocalizationsRef.current.find((loc) => loc.id === activeLocaleId) ?? null
      let next: LocalizationDraft[]
      if (original) {
        next = prev.map((loc) => (loc.id === activeLocaleId ? { ...original } : loc))
      } else {
        next = prev.filter((loc) => loc.id !== activeLocaleId)
        if (next.length === 0) {
          next = [createLocalizationDraft('en')]
        }
      }
      syncOriginalLocalizations(next)
      return next
    })
    setActiveLocaleId(null)
  }

  const handleCompleteLocaleEdit = () => {
    if (!activeLocaleId) return
    syncOriginalLocalizations(localizations)
    setActiveLocaleId(null)
  }

  const handleVersionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedConsent) return

    let validationError: string | null = null
    const preparedLocalizations: Localization[] = []
    localizations.forEach((entry) => {
      const language = entry.language.trim()
      if (!language) {
        validationError = 'Provide a language code for each localization.'
        return
      }
      if (isAttributeType) {
        const label = entry.label?.trim()
        if (!label) {
          validationError = 'Attribute localizations must include a label.'
          return
        }
        preparedLocalizations.push({
          language,
          label,
          description: entry.description?.trim() || undefined,
        })
        return
      }
      const html = entry.html?.trim()
      if (!html) {
        validationError = 'Localized HTML content is required for each locale.'
        return
      }
      preparedLocalizations.push({ language, html })
    })

    if (preparedLocalizations.length !== localizations.length) {
      onError(validationError ?? 'Fill in the required localization fields.')
      return
    }

    setCreatingVersion(true)
    try {
      if (editingVersionId) {
        await adminApi.updateVersion(selectedConsent._id, editingVersionId, {
          localizations: preparedLocalizations,
        })
      } else {
        await adminApi.createVersion(selectedConsent._id, {
          localizations: preparedLocalizations,
        })
      }
      setLocalizations([createLocalizationDraft('en')])
      setActiveLocaleId(null)
      setEditingVersionId(null)
      setShowVersionForm(false)
      await loadVersions(selectedConsent._id)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to create version')
    } finally {
      setCreatingVersion(false)
    }
  }

  const handleUpdateDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedConsent || !detailsChanged) {
      setShowEditDetails(false)
      return
    }

    const payload: { name?: string; description?: string } = {}
    if (editDetailsForm.name.trim() !== selectedConsent.name) {
      payload.name = editDetailsForm.name.trim()
    }
    if (
      (editDetailsForm.description ?? '').trim() !==
      (selectedConsent.description ?? '')
    ) {
      payload.description = editDetailsForm.description
    }

    setDetailsBusy(true)
    try {
      await adminApi.updateConsent(selectedConsent._id, payload)
      await loadConsents(selectedConsent._id)
      setShowEditDetails(false)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to update consent')
    } finally {
      setDetailsBusy(false)
    }
  }

  const handleDeleteConsent = async () => {
    if (!selectedConsent) return
    setDeleteBusy(true)
    try {
      await adminApi.deleteConsent(selectedConsent._id)
      setShowDeleteConfirm(false)
      setDeleteConfirmation('')
      setSelectedConsentId(null)
      await loadConsents()
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to delete consent')
    } finally {
      setDeleteBusy(false)
    }
  }

  const toggleDeleteConfirm = () => {
    if (!(selectedConsent?.canDelete ?? true) || deleteBusy) return
    setShowDeleteConfirm((prev) => !prev)
    setDeleteConfirmation('')
  }

  const openBlankVersionForm = () => {
    hydrateLocalizationDrafts(undefined, { focusFirst: true })
    setEditingVersionId(null)
    setShowVersionForm(true)
    setPreviewVisibility(true)
    setShowClonePrompt(false)
  }

  const openCloneVersionForm = () => {
    if (!selectedConsent?.activeVersion) return
    hydrateLocalizationDrafts(selectedConsent.activeVersion.localizations)
    setEditingVersionId(null)
    setShowVersionForm(true)
    setPreviewVisibility(false)
    setShowClonePrompt(false)
  }

  const handleNewVersionButton = () => {
    if (showVersionForm) {
      resetVersionForm()
      return
    }
    if (showClonePrompt) {
      setShowClonePrompt(false)
      return
    }

    if (selectedConsent?.activeVersion) {
      setShowClonePrompt(true)
    } else {
      openBlankVersionForm()
    }
  }

  const ensureVersionExpanded = (versionId: string) => {
    setExpandedVersions((prev) => ({ ...prev, [versionId]: true }))
  }

  const startEditingVersion = (version: ConsentVersion) => {
    ensureVersionExpanded(version._id)
    setLocalesForVersion(version, true)
    setShowVersionForm(true)
    setEditingVersionId(version._id)
    hydrateLocalizationDrafts(version.localizations)
    setPreviewVisibility(false)
    setShowClonePrompt(false)
  }

  const resetVersionForm = () => {
    setShowVersionForm(false)
    setEditingVersionId(null)
    hydrateLocalizationDrafts()
    setPreviewVisibility(false)
    setShowClonePrompt(false)
    setActiveLocaleId(null)
  }

  const handlePublish = async (version: ConsentVersion) => {
    setCreatingVersion(true)
    try {
      await adminApi.publishVersion(version.consent, version._id)
      await Promise.all([loadConsents(), loadVersions(version.consent)])
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to publish version')
    } finally {
      setCreatingVersion(false)
    }
  }

  const handleDeactivate = async (version: ConsentVersion) => {
    setCreatingVersion(true)
    try {
      await adminApi.deactivateVersion(version.consent, version._id)
      await Promise.all([loadConsents(), loadVersions(version.consent)])
      setConfirmDeactivateId(null)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to deactivate version')
    } finally {
      setCreatingVersion(false)
    }
  }

  const filteredConsents = useMemo(
    () => consents.filter((consent) => consent.type === activeType),
    [consents, activeType],
  )

  const versions = selectedConsent ? versionsByConsent[selectedConsent._id] ?? [] : []
  const attributeVersion = useMemo(
    () => (isAttributeType ? versions[0] ?? null : null),
    [isAttributeType, versions]
  )
  const attributeStatus = attributeVersion ? normalizeStatus(attributeVersion.status) : null
  const attributeIsActive = attributeStatus === 'active'
  const handleAttributeEditorToggle = () => {
    if (!isAttributeType) {
      handleNewVersionButton()
      return
    }
    if (showVersionForm) {
      resetVersionForm()
      return
    }
    if (attributeVersion) {
      startEditingVersion(attributeVersion)
    } else {
      openBlankVersionForm()
    }
  }
  const categorized = versions.reduce(
    (acc, version) => {
      const status = normalizeStatus(version.status)
      if (status === 'active') {
        acc.active.push(version)
      } else if (status === 'draft') {
        acc.draft.push(version)
      } else {
        acc.history.push(version)
      }
      return acc
    },
    { active: [] as ConsentVersion[], draft: [] as ConsentVersion[], history: [] as ConsentVersion[] }
  )
  const activeVersions = categorized.active
  const draftVersions = categorized.draft
  const historicalVersions = categorized.history
  const selectedTypeLabel = CONSENT_TYPE_LABELS[activeType]
  const typeNames = useMemo(() => {
    const map = new Map<string, Set<string>>()
    CONSENT_TYPES.forEach((type) => map.set(type, new Set()))
    consents.forEach((consent) => {
      const bucket = map.get(consent.type)
      bucket?.add(sanitizeName(consent.name))
    })
    return map
  }, [consents])
  const activeLocalization = useMemo(
    () => (activeLocaleId ? localizations.find((loc) => loc.id === activeLocaleId) ?? null : null),
    [activeLocaleId, localizations]
  )
  const previewEnabled = showPreviewPane && Boolean(activeLocalization) && !isAttributeType

  const isLocalizationDirty = useCallback((locale: LocalizationDraft) => {
    const original =
      originalLocalizationsRef.current.find((entry) => entry.id === locale.id) ?? null
    if (!original) {
      return Boolean(
        locale.language.trim() ||
        locale.html?.trim() ||
        locale.label?.trim() ||
        locale.description?.trim()
      )
    }
    const fields: Array<keyof LocalizationDraft> = ['language', 'html', 'label', 'description']
    return fields.some((field) => (locale[field] ?? '') !== (original[field] ?? ''))
  }, [])

  const activeLocaleDirty = useMemo(
    () => (activeLocalization ? isLocalizationDirty(activeLocalization) : false),
    [activeLocalization, isLocalizationDirty]
  )

  const inactiveLocalizations = useMemo(
    () => localizations.filter((entry) => entry.id !== activeLocaleId),
    [activeLocaleId, localizations]
  )

  const toggleLocale = (versionId: string, index: number) => {
    const key = `${versionId}-${index}`
    setExpandedLocales((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? true),
    }))
  }

  const setLocalesForVersion = (version: ConsentVersion, expand: boolean) => {
    setExpandedLocales((prev) => {
      const next = { ...prev }
      version.localizations.forEach((_, index) => {
        next[`${version._id}-${index}`] = expand
      })
      return next
    })
  }

  const renderVersionCard = (version: ConsentVersion) => {
    const status = normalizeStatus(version.status)
    const isEditingTarget = editingVersionId === version._id
    const isExpanded = isEditingTarget ? false : expandedVersions[version._id] ?? false
    const isAttributeVersion = selectedConsent?.type === 'attribute'
    return (
      <div key={version._id} className="version-card">
        <div className="version-header">
          <div>
            <strong>v{version.versionNumber}</strong>
            <span className={`pill pill-${status}`}>
              {CONSENT_STATUS_BADGES[status]}
            </span>
            {status === 'active' && version.publishedAt && (
              <span className="timestamp">· Published {new Date(version.publishedAt).toLocaleString()}</span>
            )}
          </div>
          <p>
            Localizations: {version.localizations.map((loc) => loc.language).join(', ')}
          </p>
        </div>
        <div className="version-actions">
          <button
            className="ghost"
            disabled={isEditingTarget}
            onClick={() =>
              setExpandedVersions((prev) => ({
                ...prev,
                [version._id]: !isExpanded,
              }))
            }
          >
            {isEditingTarget ? 'Editing below' : isExpanded ? 'Hide content' : 'View content'}
          </button>
          {status === 'draft' && (
            <>
              {isEditingTarget ? (
                <button className="ghost" onClick={resetVersionForm}>
                  Cancel edit
                </button>
              ) : (
                <button className="ghost" onClick={() => startEditingVersion(version)}>
                  Edit draft
                </button>
              )}
              <button onClick={() => handlePublish(version)} disabled={creatingVersion}>
                Publish
              </button>
            </>
          )}
          {status === 'active' && (
            <button
              className={confirmDeactivateId === version._id ? 'danger' : ''}
              disabled={creatingVersion}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => {
                if (confirmDeactivateId === version._id) {
                  handleDeactivate(version)
                } else {
                  setConfirmDeactivateId(version._id)
                }
              }}
            >
              {confirmDeactivateId === version._id ? 'Confirm deactivate' : 'Deactivate'}
            </button>
          )}
        </div>
        {isExpanded && version.localizations.length > 1 && (
          <div className="locale-controls">
            <button className="ghost" onClick={() => setLocalesForVersion(version, false)}>
              Collapse locales
            </button>
            <button className="ghost" onClick={() => setLocalesForVersion(version, true)}>
              Expand locales
            </button>
          </div>
        )}
        {isExpanded && (
          <div className="version-content">
            {version.metadata && (
              <div className="metadata-preview">
                <p className="eyebrow subtle">Metadata</p>
                <pre>{JSON.stringify(version.metadata, null, 2)}</pre>
              </div>
            )}
                {version.localizations.map((loc, index) => {
                  const localeKey = `${version._id}-${index}`
                  const localeExpanded = expandedLocales[localeKey] ?? true
                  return (
                    <div key={localeKey} className={`localization-preview ${localeExpanded ? 'open' : 'collapsed'}`}>
                      <button
                    type="button"
                    className="localization-preview__header"
                    onClick={() => toggleLocale(version._id, index)}
                    aria-expanded={localeExpanded}
                  >
                    <strong>{loc.language.toUpperCase()}</strong>
                    <span className={`chevron ${localeExpanded ? 'open' : ''}`} />
                  </button>
                      {localeExpanded && (
                        isAttributeVersion ? (
                          <div className="attribute-preview">
                            <p className="attribute-preview__label">
                              {loc.label || 'No label provided'}
                            </p>
                            <p className="attribute-preview__description">
                              {loc.description || 'No description available.'}
                            </p>
                          </div>
                        ) : (
                          <div
                            className="html-preview"
                            dangerouslySetInnerHTML={{
                              __html: loc.html || '<p>No content</p>',
                            }}
                          />
                        )
                      )}
                    </div>
                  )
                })}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="panel__header">
        <div>
          <p className="eyebrow">Consents</p>
          <h2>Templates & versions</h2>
        </div>
      </div>
      <p className="panel__description">
        Model mandatory documents, optional attributes, and legal bindings. Draft localized versions
        and control publication windows in one place.
      </p>

      <div
        className={`two-column ${
          showVersionForm || Object.values(expandedVersions).some(Boolean) ? 'working' : ''
        } ${
          showVersionForm ? 'editing' : ''
        }`}
      >
        <section>
          <div className="type-tabs">
            {CONSENT_TYPES.map((type) => (
              <button
                key={type}
                className={type === activeType ? 'active' : ''}
                onClick={() => setActiveType(type)}
              >
                {CONSENT_TYPE_LABELS[type]}
              </button>
            ))}
          </div>

          <div className="create-trigger">
            <div>
              <h3>{selectedTypeLabel} templates</h3>
              <p>
                Mandatory rules are applied automatically. Draft as many variations as needed per
                language.
              </p>
            </div>
            <button onClick={openCreateForm}>New {selectedTypeLabel}</button>
          </div>

          {showCreateForm && (
            <form className="form-vertical create-form" onSubmit={handleConsentSubmit}>
              <p className="eyebrow subtle">Creating {selectedTypeLabel}</p>
              <label>
                <span>Name</span>
                <input
                  type="text"
                  placeholder={`e.g. ${selectedTypeLabel} name`}
                  value={consentForm.name}
                  onChange={(event) => {
                    const value = event.target.value
                    setConsentForm((prev) => ({ ...prev, name: value }))
                    const error = validateConsentName(value, consentForm.type)
                    setConsentFormError(error)
                  }}
                  required
                />
                {consentFormError && <small className="error-text">{consentFormError}</small>}
              </label>
              <label>
                <span>Description (optional)</span>
                <textarea
                  placeholder="Internal context"
                  value={consentForm.description}
                  onChange={(event) =>
                    setConsentForm((prev) => ({ ...prev, description: event.target.value }))
                  }
                  rows={3}
                />
              </label>
              <div className="form-actions">
                <button type="button" className="ghost" onClick={cancelCreateForm}>
                  Cancel
                </button>
                <button type="submit" disabled={creatingConsent || Boolean(consentFormError)}>
                  {creatingConsent ? 'Creating…' : 'Create template'}
                </button>
              </div>
            </form>
          )}

          <h3>Library</h3>
          {loadingConsents && filteredConsents.length === 0 ? (
            <p>Loading {selectedTypeLabel.toLowerCase()}s…</p>
          ) : filteredConsents.length === 0 ? (
            <p>No {selectedTypeLabel.toLowerCase()} templates yet.</p>
          ) : (
            <>
              <ul className="consent-list">
                {filteredConsents.map((consent) => (
                  <li
                    key={consent._id}
                    className={consent._id === selectedConsentId ? 'selected' : ''}
                  >
                  <button className="consent-card" onClick={() => setSelectedConsentId(consent._id)}>
                    <div className="consent-card__header">
                      <strong>{consent.name}</strong>
                      {consent.activeVersion ? (
                        <span className="pill pill-active">
                          Active v{consent.activeVersion.versionNumber}
                        </span>
                      ) : (
                        <span className="pill pill-inactive">No active version</span>
                      )}
                    </div>
                    <p className="consent-card__meta">
                      Mandatory: {consent.mandatory ? 'Yes' : 'No'} · Immutable:{' '}
                      {consent.immutableOnceAccepted ? 'Yes' : 'No'} · Versions:{' '}
                      {consent.latestVersionNumber || 0}
                    </p>
                    {consent.activeVersion && (
                      <p className="consent-card__meta">
                        Localizations:{' '}
                        {consent.activeVersion.localizations.map((loc) => loc.language).join(', ')} ·
                        Published{' '}
                        {consent.activeVersion.publishedAt
                          ? new Date(consent.activeVersion.publishedAt).toLocaleString()
                          : 'Pending'}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            </>
          )}
        </section>

        <section className="detail-pane">
          {!selectedConsent ? (
            <p>Select a consent on the left to manage its versions.</p>
          ) : (
            <>
              {(() => {
                const canDeleteConsent = selectedConsent.canDelete ?? true
                const deleteDisabled = !canDeleteConsent || deleteBusy
                const deleteTooltip = !canDeleteConsent
                  ? activeVersions.length > 0
                    ? 'Deactivate the current version before deleting.'
                    : 'This consent has user signatures, so it cannot be deleted.'
                  : 'Delete consent'
                return (
                  <header className="detail-header">
                    <div>
                      <p className="eyebrow">{CONSENT_TYPE_LABELS[selectedConsent.type]}</p>
                      <h3>{selectedConsent.name}</h3>
                      <p>{selectedConsent.description || 'No description provided.'}</p>
                    </div>
                    <div className="detail-actions">
                      <button className="ghost" onClick={() => setShowEditDetails((prev) => !prev)}>
                        {showEditDetails ? 'Close edit' : 'Edit details'}
                      </button>
                      <button
                        className="ghost danger"
                        type="button"
                        disabled={deleteDisabled}
                        title={deleteTooltip}
                        onClick={toggleDeleteConfirm}
                      >
                        {showDeleteConfirm ? 'Cancel delete' : 'Delete consent'}
                      </button>
                    </div>
                  </header>
                )
              })()}

              {!(selectedConsent.canDelete ?? true) && (
                <p className="delete-hint">
                  Deactivate the active version and ensure no users have signed this consent before
                  deleting it.
                </p>
              )}

              <div
                className={`detail-block collapsible ${showEditDetails ? 'open' : ''}`}
                aria-hidden={!showEditDetails}
              >
                {showEditDetails && (
                  <>
                    <h4>Edit consent details</h4>
                    <form className="form-vertical" onSubmit={handleUpdateDetails}>
                      <label>
                        <span>Name</span>
                        <input
                          type="text"
                          value={editDetailsForm.name}
                          disabled={!(selectedConsent.canDelete ?? true)}
                          title={
                            selectedConsent.canDelete
                              ? undefined
                              : 'Rename allowed only when no active version exists and no users have signed.'
                          }
                          onChange={(event) =>
                            setEditDetailsForm((prev) => ({ ...prev, name: event.target.value }))
                          }
                          required
                        />
                        {!(selectedConsent.canDelete ?? true) && (
                          <small className="delete-hint">
                            Deactivate the active version and ensure no signers to rename.
                          </small>
                        )}
                      </label>
                      <label>
                        <span>Description</span>
                        <textarea
                          rows={3}
                          value={editDetailsForm.description}
                          onChange={(event) =>
                            setEditDetailsForm((prev) => ({
                              ...prev,
                              description: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <div className="form-actions">
                        <button type="button" className="ghost" onClick={() => setShowEditDetails(false)}>
                          Cancel
                        </button>
                        <button type="submit" disabled={!detailsChanged || detailsBusy}>
                          {detailsBusy ? 'Saving…' : 'Save changes'}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>

              <div
                className={`detail-block danger-zone collapsible ${showDeleteConfirm ? 'open' : ''}`}
                aria-hidden={!showDeleteConfirm}
              >
                {showDeleteConfirm && selectedConsent.canDelete && (
                  <>
                    <h4>Delete consent</h4>
                    <p>
                      This action is permanent. You can only delete a consent with no active versions
                      and no user signatures. Type the consent name to confirm.
                    </p>
                    <input
                      type="text"
                      value={deleteConfirmation}
                      placeholder={selectedConsent.name}
                      onChange={(event) => setDeleteConfirmation(event.target.value)}
                    />
                    <div className="form-actions">
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => {
                          setShowDeleteConfirm(false)
                          setDeleteConfirmation('')
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="danger"
                        disabled={
                          deleteBusy || deleteConfirmation.trim() !== selectedConsent.name.trim()
                        }
                        onClick={handleDeleteConsent}
                      >
                        {deleteBusy ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {isAttributeType ? (
                <div className="detail-block attribute-panel">
                  <div className="detail-block__header">
                    <h4>Attribute definition</h4>
                    {attributeVersion && (
                      <span className={`pill pill-${attributeStatus ?? 'draft'}`}>
                        {CONSENT_STATUS_BADGES[attributeStatus ?? 'draft']}
                      </span>
                    )}
                  </div>
                  {attributeVersion ? (
                    <>
                      {attributeVersion.localizations.length === 0 ? (
                        <p>No locales configured yet.</p>
                      ) : (
                        <ul className="attribute-locale-list">
                          {attributeVersion.localizations.map((loc) => (
                            <li key={loc.language} className="attribute-locale">
                              <div>
                                <p className="eyebrow subtle">{(loc.language || '').toUpperCase()}</p>
                                <strong>{loc.label || 'Unnamed attribute'}</strong>
                                <p>{loc.description || 'No description provided.'}</p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="attribute-actions">
                        <button className="ghost" onClick={handleAttributeEditorToggle}>
                          {showVersionForm ? 'Close editor' : 'Edit attribute'}
                        </button>
                        {attributeIsActive ? (
                          <button
                            className={confirmDeactivateId === attributeVersion._id ? 'danger' : ''}
                            disabled={creatingVersion}
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={() => {
                              if (confirmDeactivateId === attributeVersion._id) {
                                handleDeactivate(attributeVersion)
                              } else {
                                setConfirmDeactivateId(attributeVersion._id)
                              }
                            }}
                          >
                            {confirmDeactivateId === attributeVersion._id
                              ? 'Confirm deactivate'
                              : 'Deactivate attribute'}
                          </button>
                        ) : (
                          <button
                            onClick={() => attributeVersion && handlePublish(attributeVersion)}
                            disabled={creatingVersion}
                          >
                            {creatingVersion ? 'Working…' : 'Activate attribute'}
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="attribute-empty">
                      <p>No attribute definition yet. Add localized labels to expose this preference.</p>
                      <button onClick={handleAttributeEditorToggle}>Create attribute definition</button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="detail-block">
                    <div className="detail-block__header">
                      <h4>Current version</h4>
                      <button className="ghost" onClick={handleNewVersionButton}>
                        {showVersionForm || showClonePrompt ? 'Close form' : 'New version'}
                      </button>
                    </div>
                    {activeVersions.length === 0 ? (
                      <p>No published version yet.</p>
                    ) : (
                      <div className="version-list">{activeVersions.map(renderVersionCard)}</div>
                    )}
                  </div>

                  {draftVersions.length > 0 && (
                    <div className="detail-block">
                      <div className="detail-block__header">
                        <h4>Drafts</h4>
                      </div>
                      <div className="version-list">{draftVersions.map(renderVersionCard)}</div>
                    </div>
                  )}
                </>
              )}

              {(((isAttributeType && showVersionForm) ||
                (!isAttributeType && (showClonePrompt || showVersionForm)))) && (
                <div className="detail-block version-workspace">
                  {!isAttributeType && showClonePrompt && selectedConsent.activeVersion && !showVersionForm && (
                    <div className="callout">
                      <strong>Start from current version?</strong>
                      <p>
                        Duplicate the active version to tweak languages/content, or start from a blank
                        draft.
                      </p>
                      <div className="form-actions">
                        <button type="button" className="ghost" onClick={openBlankVersionForm}>
                          Start blank
                        </button>
                        <button type="button" onClick={openCloneVersionForm}>
                          Duplicate current
                        </button>
                      </div>
                    </div>
                  )}
                  {showVersionForm && (
                    <form className="version-form" onSubmit={handleVersionSubmit}>
                      <div
                        className={`version-editor ${
                          previewEnabled ? 'with-preview' : ''
                        }`}
                      >
                        <div className="editor-main">
                          <div className="editor-controls">
                            <div>
                              <p className="eyebrow subtle">Editing</p>
                              <strong>
                                {activeLocalization
                                  ? (activeLocalization.language || 'Untitled locale').toUpperCase()
                                  : 'Choose a locale'}
                              </strong>
                            </div>
                            {!isAttributeType && (
                              <button
                                type="button"
                                className="ghost"
                                disabled={!activeLocalization}
                                onClick={() =>
                                  activeLocalization
                                    ? setPreviewVisibility(!showPreviewPane)
                                    : undefined
                                }
                              >
                                {showPreviewPane ? 'Hide preview' : 'Show preview'}
                              </button>
                            )}
                          </div>
                          {activeLocalization ? (
                            <>
                              <div className="localization-row">
                                <label>
                                  <span>Language</span>
                                  <input
                                    type="text"
                                    placeholder="en"
                                    value={activeLocalization.language}
                                    onChange={(event) =>
                                      handleLocalizationChange(
                                        activeLocalization.id,
                                        'language',
                                        event.target.value
                                      )
                                    }
                                  />
                                </label>
                                {isAttributeType ? (
                                  <>
                                    <label>
                                      <span>Label</span>
                                      <input
                                        type="text"
                                        value={activeLocalization.label ?? ''}
                                        onChange={(event) =>
                                          handleLocalizationChange(
                                            activeLocalization.id,
                                            'label',
                                            event.target.value
                                          )
                                        }
                                        required
                                      />
                                    </label>
                                    <label>
                                      <span>Description (optional)</span>
                                      <textarea
                                        placeholder="How this attribute is described to end users"
                                        rows={4}
                                        value={activeLocalization.description ?? ''}
                                        onChange={(event) =>
                                          handleLocalizationChange(
                                            activeLocalization.id,
                                            'description',
                                            event.target.value
                                          )
                                        }
                                      />
                                    </label>
                                  </>
                                ) : (
                                  <label>
                                    <span>HTML</span>
                                    <textarea
                                      placeholder="<p>Consent text…</p>"
                                      rows={6}
                                      value={activeLocalization.html ?? ''}
                                      onChange={(event) =>
                                        handleLocalizationChange(
                                          activeLocalization.id,
                                          'html',
                                          event.target.value
                                        )
                                      }
                                    />
                                  </label>
                                )}
                                <div className="localization-actions">
                                  {localizations.length > 1 && (
                                    <button
                                      type="button"
                                      className="ghost danger"
                                      onClick={() => handleRemoveLocalization(activeLocalization.id)}
                                    >
                                      Remove localization
                                    </button>
                                  )}
                                  {previewEnabled && (
                                    <span className="previewing-pill">Previewing</span>
                                  )}
                                </div>
                              </div>
                              <div className="locale-form-actions">
                                <button
                                  type="button"
                                  className="ghost"
                                  onClick={handleCancelActiveLocaleEdit}
                                >
                                  Cancel
                                </button>
                                <button type="button" onClick={handleCompleteLocaleEdit}>
                                  {activeLocaleDirty ? 'Apply changes' : 'Done editing'}
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="empty-editor">
                              <p>Select an existing locale or add a new one to begin editing.</p>
                              <button
                                type="button"
                                className="ghost"
                                onClick={handleAddLocalization}
                                disabled={Boolean(activeLocaleId)}
                              >
                                Add localization
                              </button>
                            </div>
                          )}
                        </div>
                        {previewEnabled && activeLocalization && (
                          <aside className="preview-pane">
                            <div className="preview-pane__header">
                              <div>
                                <p className="eyebrow subtle">Live preview</p>
                                <strong>
                                  {(activeLocalization?.language || 'Locale').toUpperCase()}
                                </strong>
                              </div>
                            </div>
                            <div
                              className="html-preview large"
                              dangerouslySetInnerHTML={{
                                __html:
                                  activeLocalization?.html && activeLocalization.html.trim().length > 0
                                    ? activeLocalization.html
                                    : '<p>Select a locale to preview.</p>',
                              }}
                            />
                          </aside>
                        )}
                      </div>
                      <div className="workspace-footer">
                        <div className="workspace-footer__actions">
                          <button type="button" className="ghost" onClick={resetVersionForm}>
                            Close workspace
                          </button>
                          <button type="submit" disabled={creatingVersion}>
                            {creatingVersion ? 'Saving…' : editingVersionId ? 'Update draft' : 'Save draft'}
                          </button>
                        </div>
                      </div>
                      <div className="localization-summary-list">
                        {inactiveLocalizations.map((entry) => {
                          const dirty = isLocalizationDirty(entry)
                          return (
                            <div key={entry.id} className="localization-summary">
                              <div>
                                <div className="summary-title">
                                  <strong>{entry.language || 'Untitled locale'}</strong>
                                  {isAttributeType && (entry.label ?? '').trim() && (
                                    <span className="summary-label">{entry.label}</span>
                                  )}
                                  {dirty && <span className="pill pill-draft">Edited</span>}
                                </div>
                                <p>
                                  {isAttributeType
                                    ? entry.description?.trim() || 'No description'
                                    : entry.html
                                      ? entry.html.replace(/<[^>]+>/g, '').slice(0, 120) || 'Empty content'
                                      : 'Empty content'}
                                </p>
                              </div>
                              <div className="summary-actions">
                                <button
                                  type="button"
                                  className="ghost"
                                  disabled={Boolean(activeLocaleId)}
                                  title={
                                    activeLocaleId
                                      ? 'Finish or cancel the active locale to edit another.'
                                      : undefined
                                  }
                                  onClick={() => !activeLocaleId && setEditingLocale(entry.id)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="ghost danger"
                                  onClick={() => handleRemoveLocalization(entry.id)}
                                  disabled={localizations.length === 1 || Boolean(activeLocaleId)}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          )
                        })}
                        {inactiveLocalizations.length === 0 && (
                          <p className="summary-hint">No other locales yet.</p>
                        )}
                      </div>
                    </form>
                  )}
                </div>
              )}

              {!isAttributeType && historicalVersions.length > 0 && activeVersions.length > 0 && (
                <div className="detail-block">
                  <div className="detail-block__header">
                    <h4>History</h4>
                  </div>
                  {loadingVersionsFor === selectedConsent._id && versions.length === 0 ? (
                    <p>Loading versions…</p>
                  ) : (
                    <div className="version-list">{historicalVersions.map(renderVersionCard)}</div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>

    </div>
  )
}
