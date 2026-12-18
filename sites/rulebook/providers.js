import { Engine } from "./runtime/engine.js";

export const profiles = [
  [
    "Google Gemini",
    "https://generativelanguage.googleapis.com/v1beta/openai",
    "gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemini-2.5-flash-lite",
  ],
  ["OpenAI", "https://api.openai.com/v1", "gpt-4.1-mini, gpt-4.1-nano"],
  [
    "Anthropic Claude",
    "https://api.anthropic.com/v1",
    "claude-haiku-4-5, claude-sonnet-4-6",
  ],
  ["Mozilla Otari", "https://api.otari.ai/api/v1", "alibaba/qwen3.8-flash"],
  ["Otari EU", "https://eu.api.otari.ai/api/v1", "alibaba/qwen3.8-flash"],
  ["OpenRouter", "https://openrouter.ai/api/v1", "google/gemma-4-31b-it:free"],
  ["Groq", "https://api.groq.com/openai/v1", "openai/gpt-oss-120b"],
  ["Custom OpenAI-compatible", "", ""],
];
export function personalRoute(base, models, key, blocked) {
  let url;
  try {
    url = new URL(base.trim());
  } catch {
    throw Error("Enter a valid HTTPS provider base URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    blocked.includes(url.origin) ||
    url.hostname.endsWith(".localhost") ||
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1" ||
    url.hostname === "[::1]" ||
    url.href.includes(key)
  )
    throw Error(
      "Use an external HTTPS provider. Keep credentials out of the URL.",
    );
  const order = [...new Set(models.split(",").map((x) => x.trim()))];
  if (
    order.length > 7 ||
    order.some((x) => !/^[-a-zA-Z0-9_./:]{1,128}$/.test(x) || x.includes(key))
  )
    throw Error("Use one to seven comma-separated model IDs.");
  const routerOverride = url.href
    .replace(/\/+$/, "")
    .replace(/\/chat\/completions$/, "");
  return { routerOverride, modelOverride: order[0], order, byokKey: key };
}

// Bind the visitor's choice to every session, including approved peer agents.
// Only switch on a rejected request, before any streaming output or tool call.
export class PersonalEngine extends Engine {
  constructor(options, notify) {
    super(options);
    this.order = options.order;
    this.notify = notify;
    this.cooldowns = new Map();
    this.endpoint = options.routerOverride;
  }
  async _compile(...args) {
    const session = await super._compile(...args);
    const { llm } = session;
    if (llm.baseUrl !== this.endpoint || llm.publisherFunded || llm.mock)
      throw Error("Router mismatch");
    llm.chat = async ({
      messages,
      tools,
      signal,
      onContentDelta,
      parentSpan,
      origin,
    }) => {
      for (const model of this.order) {
        if (this.cooldowns.get(model) > Date.now()) continue;
        const span = this.trace.start("model_call", {
          parent: parentSpan,
          model,
          origin,
          routerHost: new URL(this.endpoint).host,
        });
        try {
          const headers = {
            "Content-Type": "application/json",
            Authorization: "Bearer " + this.byokKey,
          };
          if (new URL(this.endpoint).hostname === "api.anthropic.com")
            headers["anthropic-dangerous-direct-browser-access"] = "true";
          const timeout = AbortSignal.timeout(45000);
          const response = await fetch(this.endpoint + "/chat/completions", {
            method: "POST",
            headers,
            redirect: "error",
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
            body: JSON.stringify({
              model,
              messages,
              stream: true,
              ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
            }),
          });
          if (!response.ok) {
            await response.body?.cancel();
            if ([429, 404, 502, 503, 504, 529].includes(response.status)) {
              const retry = response.headers.get("retry-after");
              const delay =
                Number(retry) * 1000 || Date.parse(retry) - Date.now() || 60000;
              this.cooldowns.set(model, Date.now() + Math.max(1000, delay));
              this.trace.end(span, {
                status: "error",
                httpStatus: response.status,
              });
              this.notify(model, response.status);
              continue;
            }
            this.failure = [401, 403].includes(response.status)
              ? "Provider refused the key or model access."
              : "Provider rejected the request. Check model compatibility.";
            throw Error();
          }
          const result = await llm._readSse(
            response,
            onContentDelta,
            span,
            signal,
          );
          if (!result.content && !result.toolCalls.length) throw Error();
          this.trace.end(span, {
            respModel: model,
            finishReason: result.finishReason,
            toolCalls: result.toolCalls.map((t) => t.function.name),
          });
          this.failure = "";
          return result;
        } catch {
          this.trace.end(span, { status: "error" });
          this.failure ||=
            "Provider unavailable. Check the URL, browser access (CORS) and model settings.";
          throw Error(this.failure);
        }
      }
      this.failure =
        "All selected models are unavailable. Wait or change models in settings.";
      throw Error(this.failure);
    };
    return session;
  }
}
