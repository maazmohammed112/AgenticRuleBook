# Releasing Rulebook on Vercel

The four websites use distinct HTTPS origins so browser isolation, permissions and the shared action bridge work. Local builds use reserved example domains in tests. No Vercel project, public URL or deployment is created by these tests.

## Prepare the repository

Use Node 24 and `npm ci`. Follow the [rebuild instructions](../README.md#rebuild-from-source) to obtain the pinned upstream checkout if regenerating networks. Run `npm run build`, `npm run check`, `npm test` and `npm run release:test -- --browser`. The browser test simulates HTTPS with the generated files and configured headers. Include the generated network files, runtime, pack files and licenses in Git. Exclude all secrets, real invoices and personal screenshots. The GitHub workflow builds from the upstream pin and uses simulated providers. It requires no key.

## Project configuration

Create four projects from the same repository and branch, each with the repository root as its root directory. Reserve stable domains for all four before building. Keep the framework preset on Other. The root [configuration](../vercel.json) installs with `npm ci --include=dev`, runs `npm run build:vercel` and serves `dist`. This build uses the checked-in networks. It requires no nested Git checkout. Use one clean output directory per build.

| Project | RULEBOOK_SITE | Domain variable | Secret |
| --- | --- | --- | --- |
| Main | rulebook | RULEBOOK_ORIGIN | GEMINI_API_KEY |
| India | in-gst | INDIA_ORIGIN | None |
| Germany | de-vat | GERMANY_ORIGIN | None |
| United States | us-sales | US_ORIGIN | None |

Set **all four** domain variables identically on **each** project. Each value must be a lowercase HTTPS origin without a path, port or trailing slash. See [.env.example](../.env.example). The release script rewrites public URLs and bridge allowlists, validates networks and checks publisher digests. Updating an origin or rule pack requires rebuilding the linked projects together. Keep preview environments separate from production. A random preview hostname will fail the strict origin checks.

## Gemini access and cost control

Rotate any credentials shared during testing. Set a fresh key as a sensitive environment variable on the main production project only. Never use a public client variable or put it in a manifest. Without a configured key the standard checks are available. Use a dedicated project that stays on the [Gemini Free Tier](https://ai.google.dev/gemini-api/docs/billing). Check the project's actual tier and [current model pricing](https://ai.google.dev/gemini-api/docs/pricing) before launch. The API key alone cannot establish billing status. Free-tier requests may be used by Google for product improvement. The automatic route reconstructs prompts from permitted topics, statuses, labels and IDs.

The [router](../server/routing.mjs) fixes model IDs and budgets server-side. Google enforces actual project quotas. A two-publisher review used nine requests, so requests per day are different from invoice reviews per day. Model windows, cooldowns and endpoint request limits live in each running function instance. Configure shared rate limits for POST /api/chat/completions with the hosting firewall or a shared store before allowing unrestricted traffic. Origin checks alone cannot prevent scripted calls. Keep the project on the free tier even when increasing traffic. No automatic paid fallback is configured.

## Verify after publishing

- Confirm each site opens over HTTPS without a login or redirects. Check `/agent-manifest.json`, the matching `/<network>.network.json`, `/agent-mcp.json`, `/links.json`, public discovery JSON and each publisher's `/pack.json`. Verify public reads from the caller origin, and that the main router points to its own HTTPS origin plus `/api`.
- Check GET `/api/chat/completions` returns only the enabled flag. Expect true only on the configured main project. Confirm an unapproved origin cannot POST. Never paste the production key into the browser.
- In a fresh profile run the synthetic export, allow each publisher once, inspect the trace, and check five discrepancies and seven coverage gaps. Deny a publisher, run the reverse sample read from Germany, then test a scan, a PDF, deletion, a saved report, the mobile editor and rules-only mode.
- Verify bridge frames load across these specific domains. Avoid blanket anti-framing headers on bridge documents. Recheck the [submission checklist](challenge.md#submission-checklist), validate all tax sources and obtain appropriate rights before publishing.
