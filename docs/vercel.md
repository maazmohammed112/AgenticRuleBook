# Releasing Rulebook on Vercel

## First deployment with one project

Import the repository root into Vercel. Use the **Other** framework preset, keep the repository's build settings and enable the [Vercel system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables). The main site builds with no custom variables. To enable Gemini, add these entries under **Settings → Environment Variables → Production**.

```dotenv
RULEBOOK_SITE=rulebook
GEMINI_API_KEY=replace_with_your_new_Gemini_key
```

`RULEBOOK_SITE` defaults to `rulebook`. Enter a fresh key as a sensitive value. Omit the key for a rules-only deployment. Leave all four origin variables unset for this first deployment. The build selects the production domain supplied by Vercel. If system variables are disabled, set `RULEBOOK_ORIGIN` to the main HTTPS origin instead. Use the primary production domain for Gemini. [Redeploy after editing environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables), using the latest commit on main.

Single-site mode includes the three versioned JSON packs and checks their SHA-256 digests in the browser. It supports invoice import, review, Gemini delegation and evidence. The Rule packs menu identifies bundled copies. To demonstrate independent publisher calls, permissions and the reverse bridge, use the four-site setup below.

For a quick check, open `/api/chat/completions` on the main site. It should return `{"enabled":true}` when configured. This confirms configuration only. Run a synthetic invoice and inspect Activity to verify a real provider response.

## Prepare the repository

Use Node 24 and `npm ci`. Follow the [rebuild instructions](../README.md#rebuild-from-source) to obtain the pinned upstream checkout if regenerating networks. Run `npm run build`, `npm run check`, `npm test` and `npm run release:test -- --browser`. The browser test simulates HTTPS with the generated files and configured headers. Include the generated network files, runtime, pack files and licenses in Git. Exclude all secrets, real invoices and personal screenshots. The GitHub workflow builds from the upstream pin and uses simulated providers. It requires no key.

## Four-site configuration for the challenge

Create four projects from the same repository and branch, each with the repository root as its root directory. Reserve stable domains for all four before building. Keep the framework preset on Other. The root [configuration](../vercel.json) installs with `npm ci --include=dev`, runs `npm run build:vercel` and serves `dist`. This build uses the checked-in networks. It requires no nested Git checkout. Use one clean output directory per build.

| Project | RULEBOOK_SITE | Domain variable | Secret |
| --- | --- | --- | --- |
| Main | rulebook | RULEBOOK_ORIGIN | GEMINI_API_KEY |
| India | in-gst | INDIA_ORIGIN | None |
| Germany | de-vat | GERMANY_ORIGIN | None |
| United States | us-sales | US_ORIGIN | None |

Use the actual production domain assigned to each project. Each HTTPS origin must be lowercase without a path, port or trailing slash. Vercel supplies the current project's own domain. The minimal configuration for live calls is as follows.

- On the main project, keep the two entries above and supply `INDIA_ORIGIN`, `GERMANY_ORIGIN` and `US_ORIGIN` together, each pointing to its respective publisher.
- On each publisher project, set `RULEBOOK_SITE` to the matching table value and `RULEBOOK_ORIGIN` to the main site's production origin. Omit the key.
- Explicitly setting all four domain variables on every project is also supported. If system variables are unavailable, supply all four. Keep production and preview environments separate. Cross-site checks require the configured hostnames.

The release script rewrites public URLs and bridge allowlists, validates networks and checks publisher digests. Updating an origin or rule pack requires rebuilding the linked projects together.

## Gemini access and cost control

Rotate any credentials shared during testing. Set a fresh key as a sensitive environment variable on the main production project only. Never use a public client variable or put it in a manifest. Without a configured key the standard checks are available. Use a dedicated project that stays on the [Gemini Free Tier](https://ai.google.dev/gemini-api/docs/billing). Check the project's actual tier and [current model pricing](https://ai.google.dev/gemini-api/docs/pricing) before launch. The API key alone cannot establish billing status. Free-tier requests may be used by Google for product improvement. The automatic route reconstructs prompts from permitted topics, statuses, labels and IDs.

The [router](../server/routing.mjs) fixes model IDs and budgets server-side. Google enforces actual project quotas. A two-publisher review used nine requests, so requests per day are different from invoice reviews per day. Model windows, cooldowns and endpoint request limits live in each running function instance. Configure shared rate limits for POST /api/chat/completions with the hosting firewall or a shared store before allowing unrestricted traffic. Origin checks alone cannot prevent scripted calls. Keep the project on the free tier even when increasing traffic. No automatic paid fallback is configured.

## Verify after publishing all four sites

- Confirm each site opens over HTTPS without a login or redirects. Check `/agent-manifest.json`, the matching `/<network>.network.json`, `/agent-mcp.json`, `/links.json`, public discovery JSON and each publisher's `/pack.json`. Verify public reads from the caller origin, and that the main router points to its own HTTPS origin plus `/api`.
- Check GET `/api/chat/completions` returns only the enabled flag. Expect true only on the configured main project. Confirm an unapproved origin cannot POST. Never paste the production key into the browser.
- In a fresh profile run the synthetic export, allow each publisher once, inspect the trace, and check five discrepancies and seven coverage gaps. Deny a publisher, run the reverse sample read from Germany, then test a scan, a PDF, deletion, a saved report, the mobile editor and rules-only mode.
- Verify bridge frames load across these specific domains. Avoid blanket anti-framing headers on bridge documents. Recheck the [submission checklist](challenge.md#submission-checklist), validate all tax sources and obtain appropriate rights before publishing.
