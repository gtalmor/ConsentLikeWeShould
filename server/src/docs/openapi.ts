const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Consent Like We Should APIs",
    version: "1.0.0",
    description:
      "Management, consent, and attribute APIs for the consent platform. Use `x-admin-token` for management routes and `x-api-key` for public consumption routes.",
  },
  servers: [
    {
      url: "http://localhost:4000",
      description: "Local development server",
    },
  ],
  tags: [
    { name: "Health" },
    { name: "Management", description: "Admin-only consent management APIs" },
    { name: "Consent", description: "Public consent APIs secured by API keys" },
    { name: "Attributes", description: "Attribute preference APIs" },
  ],
  components: {
    securitySchemes: {
      AdminToken: {
        type: "apiKey",
        in: "header",
        name: "x-admin-token",
      },
      ApiKeyAuth: {
        type: "apiKey",
        in: "header",
        name: "x-api-key",
      },
    },
    schemas: {
      Localization: {
        type: "object",
        properties: {
          language: { type: "string", example: "en" },
          html: {
            type: "string",
            description: "HTML payload for documents and legal bindings",
          },
          label: {
            type: "string",
            description: "Localized attribute label",
          },
          description: {
            type: "string",
            description: "Localized attribute description",
          },
        },
        required: ["language"],
      },
      ConsentVersion: {
        type: "object",
        properties: {
          _id: { type: "string" },
          consent: { type: "string" },
          versionNumber: { type: "integer" },
          status: {
            type: "string",
            enum: ["draft", "active", "inactive"],
          },
          localizations: {
            type: "array",
            items: { $ref: "#/components/schemas/Localization" },
          },
          metadata: { type: "object" },
          publishedAt: { type: "string", format: "date-time", nullable: true },
          deactivatedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
        required: ["_id", "consent", "versionNumber", "status", "localizations"],
      },
      Consent: {
        type: "object",
        properties: {
          _id: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          type: {
            type: "string",
            enum: ["document", "attribute", "legal_binding"],
          },
          mandatory: { type: "boolean" },
          immutableOnceAccepted: { type: "boolean" },
          latestVersionNumber: { type: "integer" },
          activeVersion: {
            anyOf: [{ $ref: "#/components/schemas/ConsentVersion" }, { type: "null" }],
          },
          canDelete: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
        required: ["_id", "name", "type", "mandatory", "immutableOnceAccepted"],
      },
      UserConsentSummary: {
        type: "object",
        properties: {
          userId: { type: "string" },
          pendingMandatory: { type: "array", items: { $ref: "#/components/schemas/ConsentSummaryItem" } },
          pendingOptional: { type: "array", items: { $ref: "#/components/schemas/ConsentSummaryItem" } },
          accepted: { type: "array", items: { $ref: "#/components/schemas/ConsentSummaryItem" } },
          declined: { type: "array", items: { $ref: "#/components/schemas/ConsentSummaryItem" } },
        },
      },
      ConsentSummaryItem: {
        type: "object",
        properties: {
          consentId: { type: "string" },
          consentName: { type: "string" },
          consentType: {
            type: "string",
            enum: ["document", "attribute", "legal_binding"],
          },
          versionId: { type: "string" },
          versionNumber: { type: "integer" },
          mandatory: { type: "boolean" },
          immutable: { type: "boolean" },
          status: { type: "string", enum: ["pending", "accepted", "declined"] },
          lastUpdated: { type: "string", format: "date-time", nullable: true },
        },
      },
      PendingByTypeResponse: {
        type: "object",
        properties: {
          userId: { type: "string" },
          pendingByType: {
            type: "object",
            properties: {
              document: {
                type: "array",
                items: { $ref: "#/components/schemas/ConsentSummaryItem" },
              },
              attribute: {
                type: "array",
                items: { $ref: "#/components/schemas/ConsentSummaryItem" },
              },
              legal_binding: {
                type: "array",
                items: { $ref: "#/components/schemas/ConsentSummaryItem" },
              },
            },
          },
        },
      },
      AttributeSignersResponse: {
        type: "object",
        properties: {
          consentId: { type: "string" },
          consentName: { type: "string" },
          signers: {
            type: "array",
            items: {
              type: "object",
              properties: {
                userId: { type: "string" },
                consentVersion: { type: "string" },
                signedAt: { type: "string", format: "date-time" },
                lastUpdated: { type: "string", format: "date-time" },
                immutable: { type: "boolean" },
                mandatory: { type: "boolean" },
              },
            },
          },
        },
      },
      ApiError: {
        type: "object",
        properties: {
          status: { type: "integer" },
          message: { type: "string" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "API status",
        responses: {
          200: {
            description: "Healthy response",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/admin/consents": {
      get: {
        tags: ["Management"],
        summary: "List consents",
        security: [{ AdminToken: [] }],
        responses: {
          200: {
            description: "Array of consents",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Consent" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Management"],
        summary: "Create consent",
        security: [{ AdminToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "type"],
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                  type: {
                    type: "string",
                    enum: ["document", "attribute", "legal_binding"],
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "Created consent",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Consent" },
              },
            },
          },
        },
      },
    },
    "/admin/consents/{consentId}": {
      patch: {
        tags: ["Management"],
        summary: "Update consent metadata",
        security: [{ AdminToken: [] }],
        parameters: [
          {
            name: "consentId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Updated consent",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Consent" },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Management"],
        summary: "Delete consent",
        security: [{ AdminToken: [] }],
        parameters: [
          {
            name: "consentId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Deleted consent",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Consent" },
              },
            },
          },
        },
      },
    },
    "/admin/consents/{consentId}/versions": {
      get: {
        tags: ["Management"],
        summary: "List versions for a consent",
        security: [{ AdminToken: [] }],
        parameters: [
          {
            name: "consentId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Version list",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/ConsentVersion" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Management"],
        summary: "Create draft version",
        security: [{ AdminToken: [] }],
        parameters: [
          {
            name: "consentId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["localizations"],
                properties: {
                  localizations: {
                    type: "array",
                    minItems: 1,
                    items: { $ref: "#/components/schemas/Localization" },
                  },
                  metadata: { type: "object" },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "Created version",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ConsentVersion" },
              },
            },
          },
        },
      },
    },
    "/admin/consents/{consentId}/versions/{versionId}": {
      patch: {
        tags: ["Management"],
        summary: "Update draft version",
        security: [{ AdminToken: [] }],
        parameters: [
          { name: "consentId", in: "path", required: true, schema: { type: "string" } },
          { name: "versionId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["localizations"],
                properties: {
                  localizations: {
                    type: "array",
                    minItems: 1,
                    items: { $ref: "#/components/schemas/Localization" },
                  },
                  metadata: { type: "object" },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Updated version",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ConsentVersion" },
              },
            },
          },
        },
      },
    },
    "/admin/consents/{consentId}/versions/{versionId}/publish": {
      post: {
        tags: ["Management"],
        summary: "Publish version",
        security: [{ AdminToken: [] }],
        parameters: [
          { name: "consentId", in: "path", required: true, schema: { type: "string" } },
          { name: "versionId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: {
            description: "Published version",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ConsentVersion" },
              },
            },
          },
        },
      },
    },
    "/admin/consents/{consentId}/versions/{versionId}/deactivate": {
      post: {
        tags: ["Management"],
        summary: "Deactivate active version",
        security: [{ AdminToken: [] }],
        parameters: [
          { name: "consentId", in: "path", required: true, schema: { type: "string" } },
          { name: "versionId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: {
            description: "Deactivation result",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    deactivated: { $ref: "#/components/schemas/ConsentVersion" },
                    fallback: {
                      anyOf: [
                        { $ref: "#/components/schemas/ConsentVersion" },
                        { type: "null" },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/consents/active": {
      get: {
        tags: ["Consent"],
        summary: "List active versions",
        security: [{ ApiKeyAuth: [] }],
        responses: {
          200: {
            description: "Active versions",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/ConsentVersion" },
                },
              },
            },
          },
        },
      },
    },
    "/api/consents/{consentId}/versions/{versionId}/respond": {
      post: {
        tags: ["Consent"],
        summary: "Record user response",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          { name: "consentId", in: "path", required: true, schema: { type: "string" } },
          { name: "versionId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["userId", "action"],
                properties: {
                  userId: { type: "string" },
                  action: { type: "string", enum: ["accepted", "declined"] },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "User consent record",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    userId: { type: "string" },
                    consent: { type: "string" },
                    consentVersion: { type: "string" },
                    status: { type: "string" },
                    signedAt: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/users/{userId}/consents/summary": {
      get: {
        tags: ["Consent"],
        summary: "User consent summary",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          { name: "userId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: {
            description: "Summary grouped by status",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UserConsentSummary" },
              },
            },
          },
        },
      },
    },
    "/api/users/{userId}/consents/pending": {
      get: {
        tags: ["Consent"],
        summary: "Pending consents grouped by type",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          { name: "userId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: {
            description: "Pending per type",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PendingByTypeResponse" },
              },
            },
          },
        },
      },
    },
    "/api/attributes/{consentId}/signers": {
      get: {
        tags: ["Attributes"],
        summary: "List users who accepted an attribute",
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          { name: "consentId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: {
            description: "Attribute signers",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AttributeSignersResponse" },
              },
            },
          },
        },
      },
    },
  },
};

export default openApiSpec;
