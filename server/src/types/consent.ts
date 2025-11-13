export enum ConsentType {
  DOCUMENT = "document",
  ATTRIBUTE = "attribute",
  LEGAL_BINDING = "legal_binding",
}

export enum ConsentVersionStatus {
  DRAFT = "draft",
  ACTIVE = "active",
  INACTIVE = "inactive",
}

export enum UserConsentStatus {
  ACCEPTED = "accepted",
  DECLINED = "declined",
}

export type Localization = {
  language: string;
  html?: string | null | undefined;
  label?: string | null | undefined;
  description?: string | null | undefined;
};
