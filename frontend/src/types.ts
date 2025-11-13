export const CONSENT_TYPES = ['document', 'attribute', 'legal_binding'] as const
export type ConsentType = (typeof CONSENT_TYPES)[number]

export const CONSENT_VERSION_STATUSES = ['draft', 'active', 'inactive'] as const
export type ConsentVersionStatus = (typeof CONSENT_VERSION_STATUSES)[number]

export type Localization = {
  language: string;
  html?: string | null | undefined;
  label?: string | null | undefined;
  description?: string | null | undefined;
};

export type ConsentVersion = {
  _id: string;
  consent: string;
  versionNumber: number;
  status: ConsentVersionStatus;
  localizations: Localization[];
  metadata?: Record<string, unknown> | null;
  publishedAt?: string | null;
  deactivatedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Consent = {
  _id: string;
  name: string;
  description?: string;
  type: ConsentType;
  mandatory: boolean;
  immutableOnceAccepted: boolean;
  latestVersionNumber: number;
  activeVersion?: ConsentVersion | null;
  isArchived: boolean;
  canDelete?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ApiKey = {
  _id: string;
  label: string;
  prefix: string;
  revokedAt?: string | null;
  lastUsedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GeneratedApiKeyResponse = {
  apiKey: string;
  metadata: {
    id: string;
    label: string;
    prefix: string;
    createdAt: string;
  };
};

export const CONSENT_TYPE_LABELS: Record<ConsentType, string> = {
  document: 'Document',
  attribute: 'Attribute',
  legal_binding: 'Legal Binding',
}

export const CONSENT_STATUS_BADGES: Record<ConsentVersionStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  inactive: 'Inactive',
}
