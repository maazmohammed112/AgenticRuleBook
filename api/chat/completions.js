import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { task } from "../../server/scope.mjs";
import { makeRouter } from "../../server/routing.mjs";
import { mainOrigin, siteName } from "../../server/deployment.mjs";
const route = makeRouter();
const windows = new Map();
function allow(id, max) {
  const now = Date.now();
  if (windows.size > 2000)
    for (const [k, v] of windows) if (v.until < now) windows.delete(k);
  if (windows.size > 3000 && !windows.has(id)) return false;
  if (!windows.has(id) || windows.get(id).until < now)
    windows.set(id, { until: now + 60000, n: 0 });
  return ++windows.get(id).n <= max;
}
async function readBody(req) {
  if (req.body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > 65536) throw Error();
    return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) throw Error();
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
export default async function handler(req, res) {
  const origin =
    mainOrigin(process.env) ||
    (process.env.VERCEL ? "" : "http://localhost:4180");
  const enabled =
    Boolean(process.env.GEMINI_API_KEY && origin) &&
    siteName(process.env) === "rulebook";
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Vary", "Origin");
  const fail = (code, error) => {
    res.statusCode = code;
    res.setHeader("Content-Type", "text/plain");
    res.end(error);
  };
  if (req.method === "GET") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ enabled }));
  }
  if (!enabled) return fail(503, "Automatic inference unavailable.");
  if (req.headers.origin !== origin || req.headers.authorization)
    return fail(403, "Request refused.");
  res.setHeader("Access-Control-Allow-Origin", origin);
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST");
    res.statusCode = 204;
    return res.end();
  }
  if (
    req.method !== "POST" ||
    !/^application\/json\b/i.test(req.headers["content-type"] || "")
  )
    return fail(400, "JSON required.");
  const ip =
    (process.env.VERCEL ? req.headers["x-vercel-forwarded-for"] : null) ||
    req.socket?.remoteAddress ||
    "guest";
  if (!allow(ip, 36) || !allow("all", 80))
    return fail(429, "Review limit reached. Wait a minute.");
  let payload;
  try {
    payload = task(await readBody(req));
  } catch {
    return fail(400, "Only supported invoice operations are permitted.");
  }
  const result = await route(payload, process.env.GEMINI_API_KEY);
  if (result.status === 429) {
    // A complete chat reply, with no invented verdict or tool invocation.
    const content =
      "Automatic model capacity is exhausted. Use a personal key in AI model settings or continue with standard invoice checks.";
    const chunk = {
      model: "rulebook-capacity",
      choices: [
        {
          index: 0,
          delta: { role: "assistant", content },
          finish_reason: "stop",
        },
      ],
    };
    res.setHeader("Content-Type", "text/event-stream");
    return res.end("data: " + JSON.stringify(chunk) + "\n\ndata: [DONE]\n\n");
  }
  if (result.status === 402)
    return fail(402, "Provider API budget is unavailable.");
  if (!result.res)
    return fail(503, "No model available. Use the standard checks.");
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("X-Rulebook-Model", result.model);
  // Never replay a stream after any output, particularly a tool call.
  try {
    await pipeline(Readable.fromWeb(result.res.body), res);
  } catch {
    res.destroy();
  }
}
