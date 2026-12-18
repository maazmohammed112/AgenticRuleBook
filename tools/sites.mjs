export const sites = [
  {
    dir: "rulebook",
    name: "rulebook",
    origin: "http://localhost:4180",
    title: "Open Invoice Rulebook",
  },
  {
    dir: "in-gst",
    name: "india_gst",
    origin: "http://127.0.0.1:4181",
    country: "IN",
    title: "India GST",
  },
  {
    dir: "de-vat",
    name: "germany_vat",
    origin: "http://127.0.0.1:4182",
    country: "DE",
    title: "Germany VAT",
  },
  {
    dir: "us-sales",
    name: "us_sales",
    origin: "http://127.0.0.1:4183",
    country: "US",
    title: "US sales tax",
  },
];
export const skill = ".reference/agentic-web/skills/agentify-website";
export const pin = "5aa9057dbef821083660eedae26ed507f7c16784";
export function policy(dir) {
  const others = (dir === "rulebook" ? sites.slice(1) : sites.slice(0, 1))
    .map((s) => s.origin)
    .join(" ");
  return (
    "default-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; base-uri 'none'; object-src 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://generativelanguage.googleapis.com " +
    (dir === "rulebook" ? "https: " : "") +
    others +
    "; frame-src 'self' " +
    others
  );
}
