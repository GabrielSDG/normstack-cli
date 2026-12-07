# NormStack CLI, GitHub Action & Remote MCP Server Docs

[![NormStack Compliance Score](https://normstack.io/api/badge/normstack.io.svg)](https://normstack.io/site/normstack.io)
[![Live Platform](https://img.shields.io/badge/Live-normstack.io-0ea5e9)](https://normstack.io)
[![Official MCP Registry](https://img.shields.io/badge/MCP%20Registry-v2.0.0-10b981)](https://normstack.io/mcp-server)
[![npm](https://img.shields.io/npm/v/normstack-cli?color=0ea5e9)](https://www.npmjs.com/package/normstack-cli)
[![Zero Dependencies](https://img.shields.io/badge/CLI-Zero%20Dependencies-6366f1)](#quick-start-cli)
[![Glama MCP](https://img.shields.io/badge/Glama-Grade%20A%20%C2%B7%20100%25-10b981)](https://glama.ai/mcp/connectors/io.github.GabrielSDG/normstack-mcp)
[![Serverdex](https://img.shields.io/badge/Serverdex-Verified-38bdf8)](https://serverdex.io/server/io-github-gabrielsdg-normstack-mcp)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/gabrielsdg/normstack-mcp)
[![SealKeeper SEAL](https://api.sealkeeper.run/v1/agents/s2slyvqxGc8DQFk6-wJL2msBySlil6BUOpPildILno4/badge.svg)](https://sealkeeper.run/agents/normstack.io/normstack-io)
[![mcptry](https://mcptry.com/badge/io.github.GabrielSDG/normstack-mcp)](https://mcptry.com/servers/io.github.GabrielSDG/normstack-mcp)

Official public **CLI**, **GitHub Action PR Gate**, and **Remote MCP Server documentation** for **[NormStack](https://normstack.io)** — deterministic 4-pillar Continuous Web Compliance auditing across **WCAG 2.2 / EAA / ADA Title II**, **EU AI Act Article 50**, **GDPR / LGPD / Google Consent Mode v2**, and **OWASP Security Headers** in **24 languages** (including Arabic RTL).

---

## Quick Start (CLI — Zero Dependencies)

Run a live 3-second deterministic compliance audit from any terminal (Node.js 18+):

```bash
npx normstack-cli https://normstack.io
# or install globally:
npm install -g normstack-cli
normstack https://normstack.io
```

Fail CI/CD builds if score drops below 85 or any critical issue appears:

```bash
NORMSTACK_API_KEY="YOUR_API_TOKEN" npx normstack-cli \
  --url https://your-site.com \
  --min-score 85 \
  --fail-on critical
```

---

## GitHub Actions PR Gate (with Automatic PR Comment Delta)

Block non-compliant frontend releases and post a single idempotent compliance delta comment on every Pull Request (comparing Preview vs. Production baseline + Third-Party Script Drift Radar):

```yaml
name: NormStack Compliance Gate
on: [pull_request]
permissions:
  contents: read
  pull-requests: write
jobs:
  compliance:
    runs-on: ubuntu-latest
    steps:
      - uses: GabrielSDG/normstack-cli@main
        with:
          url: https://preview.your-site.com
          baseline-url: https://your-site.com
          min-score: "85"
          fail-on: critical
          post-pr-comment: "true"
          api-key: ${{ secrets.NORMSTACK_API_KEY }}
```

---

## Remote MCP Server v2.0.0 (Claude, Cursor, Antigravity, Windsurf, VS Code)

NormStack is officially listed on the **Official MCP Registry** (`io.github.GabrielSDG/normstack-mcp` `v2.0.0`).

- **Streamable HTTP Endpoint:** `https://normstack.io/mcp`
- **Discovery Card:** `https://normstack.io/.well-known/mcp.json`
- **Google A2A Agent Card:** `https://normstack.io/.well-known/agent-card.json`
- **OpenAPI 3.1 Spec:** `https://normstack.io/openapi.json`
- **Authentication:** Requires an active **Starter, Pro, or Agency** plan API Token ([Get your API Token](https://normstack.io/pricing) · Copy from [/dashboard](https://normstack.io/dashboard)).

```json
{
  "mcpServers": {
    "normstack": {
      "url": "https://normstack.io/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer YOUR_NORMSTACK_API_TOKEN"
      }
    }
  }
}
```

### MCP Tools Exposed (6 Closed-Loop Tools)
| Tool | Description |
| :--- | :--- |
| `audit_website_compliance` | Deterministic 4-pillar audit of any public URL → score (`0–100`), Grade (`A+`–`F`), ranked code fixes, report URL, 7-file Fix Kit link & live SVG badge (saved to your workspace). |
| `crawl_site_compliance` | Multi-page crawl (up to 5 pages on Starter, up to 10 pages on Pro/Agency) → site-wide compliance score & weakest pages. |
| `get_compliance_badge_and_checklist` | Live embeddable SVG Trust Badge + Trust Center URL + checklists for startups, influencers/creators, web/ad agencies, e-commerce, EU AI Act, ADA Title II & GDPR/LGPD. |
| `list_workspace_regressions` | Lists monitored domains in your authenticated workspace with score regressions, threshold breaches & Third-Party Script Drift Radar alerts. |
| `get_fix_patch_for_finding` | Returns concrete drop-in remediation files & code patches for an owned scan or domain (filtered by `ruleId`, strict anti-IDOR). |
| `verify_remediation_live` | Re-audits a URL after fixes, diffs against your workspace baseline, verifies resolved findings & returns a SHA-256 Trust Center attestation proof. |

---

## Links
- **Web Platform (Free 3s Scanner):** https://normstack.io
- **Public MCP Registry Repo:** https://github.com/GabrielSDG/normstack-mcp
- **Live Compliance Directory:** https://normstack.io/directory
- **Plans & API Token:** https://normstack.io/pricing
