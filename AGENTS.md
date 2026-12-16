You are building "Open Invoice Rulebook" for the Open Agentic Web Challenge.
Follow skills/agentify-website/SKILL.md from cognizant-ai-labs/agentic-web and the
MVP spec in docs/worldwide_agentic_web_mvp_spec.md. Node 22+.
PRODUCT
A browser-run agentic site that checks a cross-border invoice against rule packs
published by other agentic sites. The engine contains no tax law.
HARD RULES
No tax fact (rate, threshold, field rule, country list) anywhere in engine code.
Tax facts live only in pack.json files and test fixtures.
Code computes every verdict and number. The model never outputs a figure;
it explains results and proposes panel layouts only.
Missing pack data => NOT_CHECKED. Never AGREES by default.
The runtime is copied unchanged from the skill at a pinned commit. Do not edit it.
Model output never becomes HTML. Panel proposals are JSON validated against a
closed schema; rows must cite a real result_id; values are filled by code.
The parsed invoice lives in private context (sly_data). No field may pass to
any peer network.
Every site action is registered with name, purpose, JSON Schema, effect
(read/write/irreversible) and handler. Only save_report is a write.
Four separate origins: rulebook, in-gst, de-vat, us-sales. CORS on public
artifacts only. Never GitHub Pages project sites (shared origin).
Every external contact goes through the runtime consent card naming the origin
and the request.
Fail closed with visible errors. Never retry a write with unknown outcome.
PACK CONTRACT: open-invoice-pack/1 (see docs/pack-contract.md).
Closed condition ops: eq, ne, in, not_in, lt, lte, gt, gte, exists, missing.
Verdicts: AGREES, DIFFERS, NOT_CHECKED, REFUSED, STALE.
Checks: CK1 id format, CK2 conditional required fields, CK3 code+rate,
CK4 treatment/split, CK5 arithmetic with pack rounding, CK6 thresholds.
WHEN UNSURE, stop and ask. Do not invent tax rules; leave a VERIFY marker.
