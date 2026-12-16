import { validatePanel } from "./panel/validate.js";
export const page = {};
const action = (name, description, execute, properties = {}, extra = {}) => ({
  name,
  description,
  execute,
  effect: "read",
  inputSchema: {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  },
  ...extra,
});
export const shared = action(
  "sample_verdict",
  "Read a build-time snapshot of verdicts for the public synthetic export sample only.",
  async () => ({
    synthetic: true,
    results: await (
      await fetch(new URL("./public-sample.json", import.meta.url))
    ).json(),
  }),
);
export function registerActions(actions) {
  actions.register(shared);
  actions.register(
    action(
      "read_invoice",
      "Get the current document privately, without returning its fields.",
      () => ({ ready: true, sly_data: { invoice: page.invoice } }),
      {},
      { slyData: { writes: ["invoice"] } },
    ),
  );
  actions.register(
    action("select_packs", "List the selected public rule pack names.", () => ({
      packs: page.selection().map((p) => p.title),
    })),
  );
  actions.register(
    action(
      "load_pack",
      "Read scope of already approved packs. No additional contact.",
      () => ({
        scopes: page.entries.map((p) => p.pack?.not_covered || p.reason),
      }),
    ),
  );
  actions.register(
    action(
      "run_checks",
      "Run deterministic checks on this page after approval. Returns labels, IDs and verdicts only.",
      async () => {
        await page.review();
        return {
          results: page.rows.map(({ id, label, verdict }) => ({
            id,
            label,
            verdict,
          })),
        };
      },
      {},
      { slyData: { reads: ["invoice"] } },
    ),
  );
  actions.register(
    action(
      "propose_panel",
      "Propose an order for all checked row IDs. Values come from code.",
      (args) => {
        try {
          page.proposal = validatePanel(args, page.rows);
          return { accepted: true };
        } catch {
          page.log("Panel rejected", "Showing the code-built table.");
          return { accepted: false };
        }
      },
      {
        panel: { type: "string", enum: ["findings"] },
        rows: { type: "array", items: { type: "string" }, maxItems: 120 },
      },
    ),
  );
  actions.register(
    action(
      "save_report",
      "Download a JSON report of current findings on explicit request only.",
      () => page.save(),
      {},
      { effect: "irreversible" },
    ),
  );
}
