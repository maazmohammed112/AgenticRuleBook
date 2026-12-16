export const shared = {
  name: "coverage",
  description: "Read the public pack scope and exclusions only.",
  effect: "read",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  async execute() {
    const p = await (
      await fetch(new URL("./pack.json", import.meta.url))
    ).json();
    return {
      name: p.title,
      version: p.pack_version,
      checks: [
        ...p.id_formats,
        ...p.required_fields,
        ...p.tax_codes,
        ...p.treatment.rules,
      ]
        .map((r) => r.label)
        .concat(p.rounding ? ["Line arithmetic"] : []),
      exclusions: p.not_covered,
    };
  },
};
export function registerActions(actions) {
  actions.register(shared);
}
