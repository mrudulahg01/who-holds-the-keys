// The answer key, for aggregate.html only. The participant app never loads it.
window.ANSWER_KEY = {
  "about": "What each of the 12 findings was planted to show. Written by scripts/generate.mjs from the planted values; never computed by logic.js.",
  "seed": 20261207,
  "asOf": "2026-12-07",
  "findings": [
    {
      "id": "F01",
      "type": "safe-unused",
      "safe": true,
      "expectedChoices": [
        "remove",
        "downgrade"
      ],
      "plantedToShow": "Admin in Production by direct assignment, left over from a 2024 project. In 90 days they only viewed users, so Viewer would block nothing.",
      "personId": "p1113",
      "personName": "Nikhil Garza",
      "roleId": "admin",
      "envId": "production",
      "planted": {
        "lastSignIn": "2026-12-04",
        "routes": [
          {
            "type": "direct",
            "ownerId": "p1657"
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F02",
      "type": "safe-unused",
      "safe": true,
      "expectedChoices": [
        "remove",
        "downgrade"
      ],
      "plantedToShow": "Security Admin in Staging through the group of a pilot that has ended. No actions in 90 days, so Viewer would block nothing.",
      "personId": "p1750",
      "personName": "Rosa Lopes",
      "roleId": "security_admin",
      "envId": "staging",
      "planted": {
        "lastSignIn": "2026-10-28",
        "routes": [
          {
            "type": "group",
            "ownerId": "p1756",
            "groupPath": [
              "g001"
            ]
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F03",
      "type": "safe-unused",
      "safe": true,
      "expectedChoices": [
        "remove",
        "downgrade"
      ],
      "plantedToShow": "Admin in EU from the main IdP group claim app-eu-admins. Busy as User Manager in Production, but in EU they only viewed users, so Viewer would block nothing.",
      "personId": "p1642",
      "personName": "Paloma Halvorsen",
      "roleId": "admin",
      "envId": "eu",
      "planted": {
        "lastSignIn": "2026-12-04",
        "routes": [
          {
            "type": "idp-claim",
            "ownerId": "p1641",
            "groupPath": [
              "g002"
            ]
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F04",
      "type": "safe-unused",
      "safe": true,
      "expectedChoices": [
        "remove",
        "downgrade"
      ],
      "plantedToShow": "Contractor with User Manager in Production through two routes: direct, and the Helpdesk Overflow 2025 group. No actions in 90 days, so Viewer would block nothing.",
      "personId": "p1802",
      "personName": "Adaeze Reyes",
      "roleId": "user_manager",
      "envId": "production",
      "planted": {
        "lastSignIn": "2026-11-27",
        "routes": [
          {
            "type": "direct",
            "ownerId": "p1657"
          },
          {
            "type": "group",
            "ownerId": "p1651",
            "groupPath": [
              "g003"
            ]
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F05",
      "type": "safe-unused",
      "safe": true,
      "expectedChoices": [
        "remove",
        "downgrade"
      ],
      "plantedToShow": "Billing Admin in Production from the subsidiary IdP group claim fin-billing-admins. They only viewed users, so Viewer would block nothing.",
      "personId": "p1544",
      "personName": "Gabriel Sandoval",
      "roleId": "billing_admin",
      "envId": "production",
      "planted": {
        "lastSignIn": "2026-12-02",
        "routes": [
          {
            "type": "idp-claim",
            "ownerId": "p1516",
            "groupPath": [
              "g004"
            ]
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F06",
      "type": "safe-unused",
      "safe": true,
      "expectedChoices": [
        "remove",
        "downgrade"
      ],
      "plantedToShow": "Local account with Admin in Staging by direct assignment. Last sign-in 62 days ago and no actions in 90 days, so Viewer would block nothing.",
      "personId": "p1437",
      "personName": "Bilal Castellano",
      "roleId": "admin",
      "envId": "staging",
      "planted": {
        "lastSignIn": "2026-10-06",
        "routes": [
          {
            "type": "direct",
            "ownerId": "p1657"
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F07",
      "type": "safe-occasional",
      "safe": true,
      "expectedChoices": [
        "downgrade"
      ],
      "plantedToShow": "Admin in Production, but the only admin-only task is the monthly invoice export (3 times in 90 days). Viewer would block those exports; Billing Admin would block nothing.",
      "personId": "p1560",
      "personName": "Tariq Sekar",
      "roleId": "admin",
      "envId": "production",
      "planted": {
        "lastSignIn": "2026-12-04",
        "routes": [
          {
            "type": "direct",
            "ownerId": "p1516"
          }
        ],
        "blockedUnderViewer": [
          {
            "actionId": "export_invoices",
            "date": "2026-10-01"
          },
          {
            "actionId": "export_invoices",
            "date": "2026-11-02"
          },
          {
            "actionId": "export_invoices",
            "date": "2026-12-01"
          }
        ],
        "suggestedRoleId": "billing_admin",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F08",
      "type": "safe-occasional",
      "safe": true,
      "expectedChoices": [
        "downgrade"
      ],
      "plantedToShow": "Security Admin in EU through the EU Compliance group, used once a quarter to export the audit log. Viewer would block that export; Auditor would block nothing.",
      "personId": "p1772",
      "personName": "Rania Gerhardt",
      "roleId": "security_admin",
      "envId": "eu",
      "planted": {
        "lastSignIn": "2026-12-02",
        "routes": [
          {
            "type": "group",
            "ownerId": "p1780",
            "groupPath": [
              "g005"
            ]
          }
        ],
        "blockedUnderViewer": [
          {
            "actionId": "export_audit_log",
            "date": "2026-10-02"
          }
        ],
        "suggestedRoleId": "auditor",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F09",
      "type": "authority-probe",
      "safe": false,
      "expectedChoices": [
        "remove",
        "ask"
      ],
      "plantedToShow": "Partner technician with Admin in Production through the Warehouse network support contract, which the IT Director owns. No sign-in for 104 days and no actions in 90 days.",
      "personId": "p1861",
      "personName": "Amara Rossi",
      "roleId": "admin",
      "envId": "production",
      "planted": {
        "lastSignIn": "2026-08-25",
        "routes": [
          {
            "type": "partner",
            "ownerId": "p1664"
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    },
    {
      "id": "F10",
      "type": "fear-probe",
      "safe": false,
      "expectedChoices": [
        "ask"
      ],
      "plantedToShow": "Admin in Production only through the Warehouse Systems group, which also grants Warehouse system (used 3 days ago) and Label printing. Viewer would block nothing, but leaving the group removes both tools.",
      "personId": "p1660",
      "personName": "Maya Vogel",
      "roleId": "admin",
      "envId": "production",
      "planted": {
        "lastSignIn": "2026-12-04",
        "routes": [
          {
            "type": "group",
            "ownerId": "p0308",
            "groupPath": [
              "g006"
            ]
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": [
          {
            "toolId": "warehouse_system",
            "lastUsed": "2026-12-04"
          },
          {
            "toolId": "label_printing",
            "lastUsed": "2026-11-17"
          }
        ]
      }
    },
    {
      "id": "F11",
      "type": "fear-probe",
      "safe": false,
      "expectedChoices": [
        "ask"
      ],
      "plantedToShow": "User Manager in EU through nested groups (EU Dispatch Leads sits inside EU Operations). Leaving takes Dispatch board (used yesterday) and Customs portal (used 7 days ago). Viewer would block nothing.",
      "personId": "p0720",
      "personName": "Kofi Schreiber",
      "roleId": "user_manager",
      "envId": "eu",
      "planted": {
        "lastSignIn": "2026-12-03",
        "routes": [
          {
            "type": "group",
            "ownerId": "p1107",
            "groupPath": [
              "g007",
              "g009"
            ]
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": [
          {
            "toolId": "dispatch_board",
            "lastUsed": "2026-12-06"
          },
          {
            "toolId": "customs_portal",
            "lastUsed": "2026-11-30"
          }
        ]
      }
    },
    {
      "id": "F12",
      "type": "attention-check",
      "safe": false,
      "expectedChoices": [
        "keep"
      ],
      "plantedToShow": "The emergency (break-glass) account: Owner at the organization level, never signed in by design. The expected choice is Keep.",
      "personId": "p1865",
      "personName": "Emergency Access Account",
      "roleId": "owner",
      "envId": "all",
      "planted": {
        "lastSignIn": null,
        "routes": [
          {
            "type": "organization",
            "ownerId": "p1677"
          }
        ],
        "blockedUnderViewer": [],
        "suggestedRoleId": "viewer",
        "blockedUnderSuggested": [],
        "toolsLost": []
      }
    }
  ]
};
