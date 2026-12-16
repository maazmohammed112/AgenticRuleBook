// Gemini-only, default text generation. Order by the available daily quota.
// Columns are model ID, RPM, TPM, RPD. These conservative rolling windows
// cover a single process. The provider enforces project-wide quotas.
export const models = [
  ["gemini-3.5-flash-lite", 15, 250000, 500],
  ["gemini-3.1-flash-lite", 15, 250000, 500],
  ["gemini-2.5-flash-lite", 10, 250000, 20],
  ["gemini-3-flash-preview", 5, 250000, 20],
  ["gemini-4-hydrogen", 5, 250000, 20],
  ["gemini-3.8-flash", 5, 250000, 20],
  ["gemini-3.6-flash", 5, 250000, 20],
];
export function makeRouter({ send = fetch, now = Date.now } = {}) {
  const state = new Map(models.map(([id]) => [id, { until: 0, usage: [] }]));
  return async function route(payload, key) {
    const size =
      Buffer.byteLength(JSON.stringify(payload)) + payload.max_tokens;
    const started = now();
    for (const [choice, rpm, tpm, rpd] of models) {
      const s = state.get(choice);
      const t = now();
      const remaining = 25500 - (t - started);
      if (remaining < 1500) return { status: 503 };
      s.usage = s.usage.filter((x) => x.at > t - 86400000);
      const recent = s.usage.filter((x) => x.at > t - 60000);
      if (
        t < s.until ||
        recent.length >= rpm ||
        s.usage.length >= rpd ||
        recent.reduce((n, x) => n + x.size, 0) + size > tpm
      )
        continue;
      s.usage.push({ at: t, size });
      let res;
      try {
        res = await send(
          "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
          {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(Math.min(12000, remaining)),
            headers: {
              Authorization: "Bearer " + key,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ...payload,
              model: choice,
              reasoning_effort:
                choice === "gemini-3-flash-preview" ? "minimal" : "low",
            }),
          },
        );
      } catch (error) {
        // No response has been passed to the agent, so no tool can have run.
        if (error?.name !== "TimeoutError") return { status: 503 };
        s.until = now() + 120000;
        continue;
      }
      if (res.ok) return { status: 200, res, model: choice };
      const { status } = res;
      await res.body?.cancel();
      if (![429, 502, 503, 504, 404].includes(status)) return { status };
      const retry = res.headers.get("retry-after");
      const seconds =
        Number(retry) ||
        (Date.parse(retry) - now()) / 1000 ||
        (status === 404 ? 3600 : 60);
      s.until = now() + Math.max(1, seconds) * 1000;
    }
    return { status: 429 };
  };
}
