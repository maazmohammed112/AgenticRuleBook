# Open Invoice Rulebook

**Catch invoice errors before you send or pay a bill.** A freelancer in Bengaluru invoices a customer in Berlin. With the freelancer’s permission, two agentic websites supply their own checks. Rulebook applies those checks in the browser, shows which values differ, and links each finding to its source. The invoice stays with the freelancer.

Built by Mohammed Maaz for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/).

[Run locally](#quick-start) · [Challenge walkthrough](docs/challenge.md) · [Publish a rule pack](docs/pack-contract.md) · [Pack template](pack-template/pack.json) · [Vercel setup](docs/vercel.md)

![Live Gemini review of the synthetic India-to-Germany invoice, showing five discrepancies and seven unchecked items](docs/screens/gemini.png)

## Cognizant Agentic Web and Gemini

Rulebook uses [Cognizant AI Labs’ Agentic Web repository](https://github.com/cognizant-ai-labs/agentic-web) and its [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/5aa9057dbef821083660eedae26ed507f7c16784/docs/worldwide_agentic_web_mvp_spec.md). We used the [agentify-website skill](https://github.com/cognizant-ai-labs/agentic-web/tree/5aa9057dbef821083660eedae26ed507f7c16784/skills/agentify-website) to build four browser networks. Each site serves the unchanged upstream runtime, a HOCON agent definition, a resolved network and an agent manifest.

**Model provider.** We use the **Google Gemini API** for delegation, tool calls, ordering findings and explaining results. We did not use **Mozilla Otari** because we did not have a redemption code for the challenge credits. Otari is [optional in the challenge](https://github.com/cognizant-ai-labs/agentic-web#mozillas-otari). The upstream runtime includes its standard provider adapters. Rulebook’s automatic route calls Gemini directly.

| Network | HOCON definition | What the agent does |
| --- | --- | --- |
| Rulebook | [rulebook.hocon](sites/rulebook/rulebook.hocon) | The front desk delegates to the checker, which runs approved website actions and proposes a findings order. |
| India GST | [india_gst.hocon](sites/in-gst/india_gst.hocon) | Describes the scope of the India pack. |
| Germany VAT | [germany_vat.hocon](sites/de-vat/germany_vat.hocon) | Describes the scope of the Germany pack. |
| US sales tax | [us_sales.hocon](sites/us-sales/us_sales.hocon) | Describes available checks and gaps in rate coverage. |

These HOCON files use JSON syntax to define agent instructions, tool schemas, delegation and data sharing. The [build script](tools/build.mjs) invokes Cognizant’s network builder. The [main manifest](sites/rulebook/agent-manifest.json) connects the browser to the [resolved network](sites/rulebook/rulebook.network.json) and its permitted peers.

### What to try

1. **Approve two publishers.** Check the sample export and inspect each destination and public request. Declining a publisher leaves a visible gap.
2. **Correct a discrepancy.** Inspect the line total and its evidence. Change the amount from 120001 to 120000 and check again. Five differences become four.
3. **Inspect both directions.** Open Activity to follow delegation. Then open the [Germany site](http://127.0.0.1:4182) and request Rulebook’s public synthetic verdicts. This shared action has no access to the active invoice.

The three rule publishers are separate origins maintained by the same developer. Their example packs have limited coverage. A match does not establish tax compliance.

## Quick start

Use Node 24 and npm. The checked-in networks support a rules-only review without a key. To enable agents, copy [.env.example](.env.example) to a private `.env.local` file and set `GEMINI_API_KEY` for a Google AI Studio Free Tier project. Keep this file out of Git. The server reads the key at startup.

```powershell
git clone https://github.com/maazmohammed112/AgenticRuleBook.git
cd AgenticRuleBook
npm ci
npm start
```

Open [Rulebook](http://localhost:4180) and select **Check invoice**. Choose **Allow once** twice. Expect five discrepancies and seven gaps across twelve pack checks. Edit the line total to 120000 and run again to see four discrepancies. Try a domestic sample for a rate comparison, or the US sample for an unsupported rate. Choose **Upload invoice** for PDF, PNG, WebP, JPEG, JSON or plain text, or drag a document onto the page. **Paste** accepts text and Rulebook JSON. **New invoice** creates an editable record from scratch.

## How it works

- Browser-side PDF.js handles text PDFs. Self-hosted Tesseract OCR handles scans and images in English. Neither extraction path calls an AI API. Limits are 25 MB per document, 20 PDF pages, 200,000 characters and 80 invoice lines. Review every field before saving. Scans, unusual layouts, tax-inclusive pricing, discount lines and ambiguous dates can be misread. Logo detection is a heuristic for colored marks near the top of the first page. The preview shows that first page.
- **Invoices** searches previously saved records. IndexedDB keeps the original document, extracted text, normalized invoice and most recent review together on this browser origin. Deleting an invoice deletes those records. Back up important records with the JSON, original and report downloads. Clearing browser data removes stored invoices. There is no account sync, server backup or additional encryption at rest.
- In addition to pack checks, saved invoices get arithmetic, date, duplicate and payment checks. Calculations use printed rates. Duplicate detection matches supplier name, country and invoice number. Only invoices explicitly marked open can be flagged past due. A missing tax amount is unknown. Charges and discounts that were not entered are treated as zero. A previous review is a snapshot, so run again after a date change or a related edit.
- The default path uses the same-origin [Gemini function](api/chat/completions.js). The [backend](server/routing.mjs) selects chat models with tool support and respects per-model cooldowns. **Model settings** can switch to rules alone or an optional personal model and key held in tab memory. Delete the key when finished. The app converts questions to supported invoice topics and languages. Only controlled topics, public scopes, labels, identifiers and statuses are used for inference. The engine computes amounts and verdicts. Google may use free-tier content to improve its products.
- The default is Gemini 3.5 Flash-Lite. Only Gemini text models with standard free-tier input and output and positive project quotas are eligible. The server skips exhausted models and returns to standard checks if routing fails. Model eligibility cannot enforce a project’s billing tier. Keep the project on the [Free Tier](https://ai.google.dev/gemini-api/docs/billing) and periodically check [pricing](https://ai.google.dev/gemini-api/docs/pricing).
- A [live synthetic review](docs/screens/gemini.png) completed nine model calls using Gemini 3.5 Flash-Lite, including tool calls on the India and Germany networks, a validated layout and a grounded explanation.

![Review before saving](docs/screens/import.png)

## Judge walkthrough and personal keys

Open [Rulebook](https://agenticrulebook.vercel.app/) and choose **Check invoice**. The single-site deployment uses bundled, verified rule packs. The four-site setup shown in the video asks before contacting each publisher. Open a difference to see its source and use **Next difference** to walk through the review. Ask Rulebook about totals, duplicates, missing fields or corrections.

Open **AI model settings → Use a personal key**. Choose Gemini, OpenAI, Anthropic, Otari, OpenRouter, Groq or a trusted HTTPS OpenAI-compatible base URL. Enter the API model IDs your account can use, separated by commas in your preferred order. Check pricing before using a personal account. Custom gateways must support browser CORS, streaming chat completions and tools. Use a short-lived restricted key. Rulebook sends it directly to the selected provider, never to its backend or a publisher. Reload or clear the key to disconnect. The browser tries another listed model on rate limits, temporary server failures or a missing model. It never forwards the key to another provider or retries an interrupted stream.

Run the official [Stage 1 checker](https://github.com/cognizant-ai-labs/agentic-web#testing) from a current checkout of Cognizant's repository with Node 22+ and Chrome. Keep that checkout separate from the pinned build dependency.

```sh
node conformance/check_site.mjs https://agenticrulebook.vercel.app/
```

## Rebuild from source

To regenerate the networks or run the upstream checkers, clone the reference repository under the project root. The [upstream pin](tools/sites.mjs) keeps the runtime and builder on the same revision.

```powershell
git clone -c core.autocrlf=false https://github.com/cognizant-ai-labs/agentic-web.git .reference/agentic-web
git -C .reference/agentic-web checkout --detach 5aa9057dbef821083660eedae26ed507f7c16784
npm ci
npm run build
```

The [builder](tools/build.mjs) generates HOCON in JSON syntax, policy, manifests, allowlists, asset files, the checked synthetic snapshot, and calls the upstream build script. Edit the builder, [steward template](tools/steward), or pack inputs instead of generated files. All four copies of the Apache-licensed runtime come from [this upstream revision](https://github.com/cognizant-ai-labs/agentic-web/tree/5aa9057dbef821083660eedae26ed507f7c16784/skills/agentify-website/runtime). The builder checks runtime file equality. Inter, Lucide and dotted-map licenses ship with the local assets.

## Verification

Run from the project root. Keep the four local sites running for the partner and browser-based commands. The browser test uses installed Chrome in a fresh profile and writes [screenshots](docs/screens).

```powershell
npm test
npm run check
node tools/lint-pack.mjs sites/in-gst/pack.json sites/de-vat/pack.json sites/us-sales/pack.json pack-template/pack.json
npm run partners
npm run browser
node tests/providers.mjs
npm run intake:test
npm run release:test -- --browser
```

The release browser test intercepts reserved HTTPS domains and loads the built files with the configured headers. Unit tests, four network builds, six partner directions and browser integration tests cover the local workflow. The intake suite exercises both PDF and OCR paths, storage, deletion, duplicate detection and automatic model switching. Run `npm run live:test` with a configured Free Tier project to repeat the live review. That test sends synthetic review operations to the provider. The sole builder warning on each site concerns disabled optional CRUSE. Rulebook uses its own narrow ID-only layout validator. Tests cover refusal, source display, edits, download confirmation, mobile width, safeguards, incoming shared reads, and a scripted streaming model test that tries to change the router through the German manifest. The scripted test intercepts model traffic. Only the separate live test contacts Google.

## Site and action inventory

| Site | Published network identifier | Capabilities |
| --- | --- | --- |
| [Rulebook](http://localhost:4180) | `http://localhost:4180/rulebook` | front_desk delegates to checker. Only front_desk can offer a download and read a public sample. |
| [India GST](http://127.0.0.1:4181) | `http://127.0.0.1:4181/india_gst` | Scope, LUT and illustrative domestic rules |
| [Germany VAT](http://127.0.0.1:4182) | `http://127.0.0.1:4182/germany_vat` | Scope, format and assumed recipient liability |
| [US sales tax](http://127.0.0.1:4183) | `http://127.0.0.1:4183/us_sales` | Scope and arithmetic, tax rates unsupported |

Identifiers are network references. Open the site root for its UI. Each has `agent-manifest.json`, a resolved `<name>.network.json`, `runtime/`, `links.json`, `agent-mcp.json`, discovery files and an action bridge. The optional public MCP server is disabled.

| Registered operation | Effect | Implementation |
| --- | --- | --- |
| read_invoice | Read | [app.js](sites/rulebook/app.js) reset and [site-actions.js](sites/rulebook/site-actions.js) put the parsed invoice in private context. |
| select_packs | Read | page.selection maps the two country codes to pinned publishers. |
| load_pack | Read | Returns approved scope only. review calls load to acquire data behind consent. |
| run_checks | Read | review uses [check](sites/rulebook/engine/checks.js) to compute results. The view shows them. Only labels, verdicts and IDs return to the model. |
| propose_panel | Read | [validatePanel](sites/rulebook/panel/validate.js) accepts a permutation of all real IDs. The page renders the original values. |
| save_report | Irreversible | save requests a JSON download after confirmation. A request is not proof of disk persistence. Unknown outcomes are never retried automatically. |
| sample_verdict | Shared read | Build-time public synthetic snapshot. The three approved partner origins can call it. No access to the open invoice. |
| coverage | Shared read | Each steward exposes the published scope to the Rulebook origin. |

Each permission names the destination and fixed scope request. Direct model-generated peer requests with any other text are declined. The browser never persists a personal key. The server reads its own key from the environment. The unchanged runtime's generic UI can persist keys on loopback, so this app uses its Engine directly. The caller supports the three configured rule publishers. There is no live tax registry, filing, independent publisher authentication or universal tax coverage.

## Release

Follow [the Vercel guide](docs/vercel.md) and [challenge checklist](docs/challenge.md). The Vercel build defaults to Rulebook with bundled, hash-verified rule packs. Add `GEMINI_API_KEY` to the main project's production environment for AI reviews. To enable cross-site consent and the reverse bridge, configure the three separate publisher projects as described in the guide. The four release outputs have been checked with reserved test origins. No public deployment is implied. Recheck upstream requirements, legal sources and ownership of the project before publishing.
