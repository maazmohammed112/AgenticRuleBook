import { Engine } from "./runtime/engine.js";
import { AgentNetwork, validateNetwork } from "./runtime/kernel.js";
import { RemoteRegistry } from "./runtime/remote.js";
import { consumeRemoteBudget } from "./runtime/runner.js";
const cases = [
  [
    "Invalid network",
    "Reference an undeclared tool.",
    () => {
      const errors = validateNetwork(
        new AgentNetwork(
          {
            tools: [
              { name: "entry", tools: ["unknown_tool"], instructions: "Read" },
            ],
          },
          "invalid",
        ),
      ).errors;
      if (errors.length) throw Error(errors.join(" "));
    },
  ],
  [
    "Composition cycle",
    "Call back into an active network.",
    () =>
      new RemoteRegistry().checkCycle(
        [location.origin + "::rulebook"],
        location.origin,
        "rulebook",
      ),
  ],
  [
    "Over budget",
    "Attempt a fifth external call.",
    () => {
      const reason = consumeRemoteBudget(
        { remoteCalls: 4, maxRemoteCalls: 4, deadline: Date.now() + 10000 },
        "extra",
      );
      if (reason) throw Error(reason);
    },
  ],
  [
    "Denied origin",
    "Try a destination outside the allowlist.",
    () =>
      new Engine()._assertAllowedPeer("https://denied.invalid", {
        allowed_peers: [],
        peer_policy: { mode: "closed" },
      }),
  ],
  [
    "Interrupted download",
    "Simulate a lost receipt. No file will be saved.",
    async () => {
      const registry = new Engine().actions;
      const scope = { base: location.origin, network: "test" };
      const def = {
        name: "save_report",
        effect: "irreversible",
        inputSchema: { type: "object", properties: {} },
        description: "Simulated receipt loss",
        timeoutMs: 110,
        execute: () => new Promise(() => {}),
      };
      registry.register(scope, def);
      const plan = registry.prepare({
        kind: "action",
        action: location.origin + "/test#save_report",
        arguments: {},
      });
      const [receipt] = await registry.execute(
        plan,
        async () => true,
        "simulation",
      );
      if (receipt.status === "unknown")
        throw Error("Unknown outcome. No automatic retry.");
    },
  ],
];
for (const [title, description, run] of cases) {
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML =
    "<div><b>" +
    title +
    "</b><small>" +
    description +
    '</small></div><button class="border" style="margin-left:auto">Run test</button>';
  row.querySelector("button").onclick = async () => {
    const result = document.querySelector("#result");
    result.textContent = "Guard did not stop this test.";
    try {
      await run();
    } catch (e) {
      result.textContent = title + " · " + e.message;
    }
  };
  document.querySelector("#tests").append(row);
}
