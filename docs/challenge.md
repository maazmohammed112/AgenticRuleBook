# Open Invoice Rulebook · Submission brief

**Pitch** — When a freelancer in Bengaluru invoices a customer in Berlin, who gets to define the checks? Rulebook lets two independent websites publish their own rules. The browser brings those rules to the invoice with the freelancer’s permission. Every finding shows its evidence, and every gap stays visible.

**Recommendation** — Keep the idea and lead with a single invoice correction. The defensible value is independent maintenance of rules, the ability to challenge a finding and a reusable format. A generic tax chatbot would give judges little reason to care about interoperability. The biggest risk here is overstating coverage. The workspace has three example publishers under one developer’s control. A second person reviewing or publishing a pack would be a useful next validation milestone. Do not claim an independent deployment, user savings or endorsement without evidence.

## What the challenge asks for

[Devpost overview](https://cognizant-agenticweb.devpost.com/) and [official rules](https://cognizant-agenticweb.devpost.com/rules) checked 16 Dec 2026. The first stage is a conformance gate. The four scoring categories then carry equal weight.

| Category | Demonstrate | Best evidence |
| --- | --- | --- |
| Implementation | The caller runs in the browser, loads two exact peer networks with consent and grounds model output in local checks | Activity, denied requests and the partner tests |
| Design | An invoice is ready immediately. Each finding opens the source and the user can revise the invoice. | Correct the line total and show five discrepancies becoming four |
| Impact | Freelancers and bookkeepers can catch preventable invoice queries before issuing a bill | Ask one bookkeeper to try the sample without coaching. Publish the pack guide and linter. |
| Idea | Multiple publishers control data independently from the checking engine | Show the German site reading the public Rulebook result back through the bridge |

A working interface is required. The challenge does not mandate a specific frontend framework, repository fork, provider or Otari account. Its submission summary treats cross-site features as optional. The [MVP profile, section 6](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md#6-mvp-interoperability-checks) includes cross-origin execution in the interoperability demonstration. Use that stricter target. The official rules reference the profile at submission opening. The [repo FAQ](https://github.com/cognizant-ai-labs/agentic-web#which-spec-version-does-the-challenge-use) accepts 0.2 and 0.3. The attached 0.3 spec and [HOCON reference](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md) matched upstream when checked.

### Implementation decisions

- Used [Cognizant's website skill](https://github.com/cognizant-ai-labs/agentic-web/tree/5aa9057dbef821083660eedae26ed507f7c16784/skills/agentify-website) and unchanged runtime. The front agent is first in tools, both agents have request schemas, named downstream tools and empty private-field sharing lists. Credentials stay out of published definitions.
- The runtime supports coded peer bundles. [resolveRemote](https://github.com/cognizant-ai-labs/agentic-web/blob/5aa9057dbef821083660eedae26ed507f7c16784/skills/agentify-website/runtime/engine.js#L462-L496) compiles the named peer with its bundle and integrity value. [Dispatch](https://github.com/cognizant-ai-labs/agentic-web/blob/5aa9057dbef821083660eedae26ed507f7c16784/skills/agentify-website/runtime/runner.js#L491-L509) invokes the sandbox and returns text to the agent loop. [The sandbox](https://github.com/cognizant-ai-labs/agentic-web/blob/5aa9057dbef821083660eedae26ed507f7c16784/skills/agentify-website/runtime/sandbox.js#L19-L82) checks supplied integrity before dispatching to a worker. This is code inspection, not an executed bundle test.
- Chose Option B to avoid sending rule values through model text. The site reads pack JSON, verifies a manifest digest plus a local pin, then checks structure. The original runtime still resolves the named steward, which supplies coverage via its bridge. A model can order validated IDs only. This custom panel is inspired by the optional CRUSE extension. No claim of native CRUSE support.
- The same-origin function uses [Google’s compatible endpoint](https://ai.google.dev/gemini-api/docs/openai) and rotates through eligible Gemini models. In a [live browser test](screens/gemini.png), Gemini 3.5 Flash-Lite completed nine requests covering internal delegation, both stewards, a validated layout and a complete explanation. Rules-only mode works independently.
- Use a short-lived low-limit key only in the UI. No Otari, Neuro SAN Studio, NANDA registration, external database or additional model is necessary for this build.

### Section 6 evidence

| Check | Local evidence | Still needed |
| --- | --- | --- |
| 1. Two agents and manifest | Both HOCON source and generated network pass the official builder | Public HTTPS URLs |
| 2. Default and selected inference | Live publisher-provided Gemini route and scripted personal-key test with removal | Check judge access and quotas on hosted domains. |
| 3. Internal delegation and site action | Live browser traced front_desk → checker → website_run_checks | Record on hosted domains |
| 4. Exact named peer following consent | Browser loaded named networks and executed real bridge actions. Both stewards ran with Gemini | Recheck with live provider on public domains |
| 5. Router and credential isolation | Browser test changed a peer router declaration. Model requests stayed on caller route. No test credential reached peers. | Repeat on hosted sites |
| 6. Private context | Test checked provider messages, activity and peer traffic for synthetic identifiers. No invoice object goes to the peer. | Record the trace during the final demo |
| 7. Bad network, cycle, budget and policy | Runtime guard examples plus a separate interrupted write simulation passed | Show these briefly in the video |

## Submission checklist

- Register and submit through [Devpost](https://cognizant-agenticweb.devpost.com/) by **11 January 2027, 9:30 pm IST** (16:00 UTC). Target 10 January. Keep the project available without charge or restrictions through 18 January, 5 pm Pacific time, which is 19 January, 6:30 am IST.
- If employed by Cognizant, a listed partner or an affiliate, check sections 3 and 4. Employee entrants and teams containing them are limited to the employee prize. The project must be outside job duties and may not use sponsor or partner resources unavailable to other entrants. Use personal synthetic examples and confirm ownership and authorization. Check the other eligibility exclusions and third-party rights.
- Host the working caller and its three peers. Submit the public caller URL and English feature description. Test the published JSON, runtime, website actions, settings, peer calls and returned sample. Publish reusable source with an appropriate open-source license after checking rights. A directory PR and separate tools are optional.
- Supply at least one screenshot. Use the [Gemini review](screens/gemini.png), [findings](screens/findings.png), [permission](screens/consent.png) and [activity](screens/activity.png) views as shot references. Retake on public domains.
- Show the working browser demo in English. The December office hour FAQ allows voice-over tools and asks entrants to label sped-up footage. Aim for 100–110 seconds. Upload publicly on YouTube and give Devpost the link. Avoid unlicensed materials, third-party trademarks, music and secrets. Supply English translations of any non-English submission material. Only if using Otari, provide the account email and brief product feedback requested on the event page.
- Run the [official Stage 1 checker](https://github.com/cognizant-ai-labs/agentic-web#testing) on the exact public URL again before the deadline. The README includes the command.

### Draft description

Open Invoice Rulebook helps freelancers and bookkeepers review a service invoice before sending it. In the synthetic India-to-Germany example, a visitor approves two rule publishers. Their networks load in the browser, while local code checks the invoice and links findings to versioned sources. The visitor can fix an amount and immediately compare the result. Missing rules and refused connections remain visible. A public sample action lets a separate website read example results without accessing the visitor’s document. Browser-based PDF extraction, OCR, a searchable invoice library and duplicate checks support real review workflows. A template and linter show how to prepare another pack. The examples illustrate a protocol and offer no tax advice.

### Demo outline for your own narration

| Time | Action | Point to make |
| --- | --- | --- |
| 0–12 s | Start on the invoice | “I’m about to send this invoice from Bengaluru to Berlin. Can I catch a problem before my customer does?” |
| 12–30 s | Approve the two websites | Each publisher owns its own checks. The browser retrieves rules, keeping invoice fields out of peer requests. |
| 30–50 s | Click the line finding and edit the amount | Show exactly why the amount is off. Run again to reduce the count. |
| 50–65 s | Inspect the German source | Show version, assumption and a direct source. Open the US example to show an uncovered rate. |
| 65–85 s | Open Activity and Test safeguards | Show the actual local agent trace from the live run and a blocked origin. Never present the scripted test as live. |
| 85–105 s | From the German publisher, read the public sample | Show the network works in both directions. End with the template and published site address. |
