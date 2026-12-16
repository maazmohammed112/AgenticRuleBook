import { Engine } from "./runtime/engine.js";
const p = await (await fetch("pack.json")).json();
document.querySelector("h1").textContent = p.title;
document.querySelector("#dates").textContent =
  p.pack_version + " · " + p.effective_from + " to " + p.effective_to;
for (const text of p.not_covered) {
  const li = document.createElement("li");
  li.textContent = text;
  document.querySelector("ul").append(li);
}
document.querySelector("form").onsubmit = async (e) => {
  e.preventDefault();
  const input = document.querySelector("input"),
    answer = document.querySelector("#answer");
  const engine = new Engine({ byokKey: input.value });
  input.value = "";
  engine.onConsent = async () => "decline";
  answer.textContent = "Reading coverage…";
  try {
    const reply = await engine.run("Describe coverage only.");
    answer.textContent = /\d/.test(reply) ? "See the pack for figures." : reply;
  } catch {
    answer.textContent = "Steward unavailable. Check your key.";
  }
};
const { sample_origin } = await (await fetch("agent-manifest.json")).json();
document.querySelector("#caller").textContent =
  "Read the public synthetic verdicts through the action bridge at " +
  sample_origin +
  ". No invoice or key is sent.";
document.querySelector("#sample").onclick = async () => {
  const output = document.querySelector("#response");
  output.textContent = "Reading…";
  try {
    const { ActionRegistry } = await import("./runtime/actions.js");
    const { registerRemoteActions } =
      await import("./runtime/action-transport.js");
    const registry = new ActionRegistry();
    const manifest = await (
      await fetch(sample_origin + "/agent-manifest.json", {
        credentials: "omit",
        redirect: "error",
      })
    ).json();
    await registerRemoteActions(
      registry,
      { base: sample_origin, network: "rulebook" },
      manifest,
    );
    const plan = registry.prepare({
      kind: "action",
      action: sample_origin + "/rulebook#sample_verdict",
      arguments: {},
    });
    const [receipt] = await registry.execute(
      plan,
      async (items) => items.every((item) => item.effect === "read"),
      crypto.randomUUID(),
    );
    if (receipt?.status !== "succeeded") throw Error();
    output.textContent = JSON.stringify(receipt.result, null, 2);
  } catch {
    output.textContent = "Public sample unavailable.";
  }
};
