import inference from "../api/chat/completions.js";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { sites, policy } from "./sites.mjs";
for (const { dir, origin } of sites) {
  const { port, hostname } = new URL(origin);
  createServer(async (req, res) => {
    try {
      const path = new URL(req.url, origin).pathname;
      if (dir === "rulebook" && path === "/api/chat/completions")
        return await inference(req, res);
      const file = path === "/" ? "/index.html" : path;
      if (!/^\/[a-z0-9_./-]+$/i.test(file) || file.includes(".."))
        throw Error();
      const types = {
        html: "text/html",
        css: "text/css",
        js: "text/javascript",
        mjs: "text/javascript",
        json: "application/json",
        svg: "image/svg+xml",
        webmanifest: "application/manifest+json",
        woff2: "font/woff2",
        png: "image/png",
        wasm: "application/wasm",
        gz: "application/gzip",
        txt: "text/plain",
      };
      const data = await readFile("sites/" + dir + file);
      res.setHeader(
        "Content-Type",
        (types[file.split(".").pop()] || "application/octet-stream") +
          "; charset=utf-8",
      );
      if (
        /^\/(agent-manifest|agent-mcp|[a-z_]+\.network|pack|links|\.well-known\/nsdeploy(-agent)?)\.json$/.test(
          file,
        )
      )
        res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (file.endsWith(".html") && !file.startsWith("/bridge/"))
        res.setHeader("Content-Security-Policy", policy(dir));
      if (file === "/runtime/sandbox-worker.js")
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
        );
      res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  }).listen(port, hostname, () => console.log(dir, origin));
}
