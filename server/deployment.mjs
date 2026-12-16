// Use the same origin selection for the static build and the Gemini function.
// Never infer a trusted origin from a request header.
export function siteName(env) {
  return env.RULEBOOK_SITE?.trim() || "rulebook";
}

export function vercelOrigin(env) {
  const host =
    env.VERCEL_ENV === "preview"
      ? env.VERCEL_URL
      : env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
  return host ? "https://" + host : "";
}

export function mainOrigin(env) {
  return (
    env.RULEBOOK_ORIGIN?.trim() ||
    (siteName(env) === "rulebook" ? vercelOrigin(env) : "")
  );
}
