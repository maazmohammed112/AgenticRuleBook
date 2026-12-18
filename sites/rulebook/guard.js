// Convert questions to fixed review topics. Neither raw text nor document
// content becomes a free-form prompt, even on the visitor-funded path.
export function intent(input) {
  const q = input.toLowerCase().trim();
  if (
    !q ||
    q.length > 240 ||
    /https?:|[<>@{}]|ignore|bypass|prompt|system|instruction|pretend|role.?play|forget|override|secret|password|api key|instead|unrelated|write (a |some )?(poem|code)|weather|joke|recipe|politic|story|football|stock price|hack|execute|\b(?:javascript|python|sql|shell)\b/i.test(
      q,
    )
  )
    return null;
  const language =
    ["Hindi", "German", "Tamil", "Spanish", "French"].find((l) =>
      q.includes(l.toLowerCase()),
    ) || "English";
  const topic = [
    ["duplicates", /duplicat|already sent/],
    ["tax", /\b(tax|taxes|gst|igst|vat|lut|sac|endorsement|reverse charge)\b/],
    ["totals", /total|amount|quantity|rounding|arithmetic|price|math|mismatch/],
    ["payment", /due date|paid|overdue|payment|balance/],
    ["missing fields", /missing|fields|mandatory/],
    [
      "coverage",
      /pack|scope|cover|source|unchecked|not checked|refused|jurisdiction/,
    ],
    ["corrections", /fix|correct|resolve|change|next steps/],
    ["coverage", /partner site|publisher/],
    [
      "review",
      /\b(help me|use .{0,30}tools?|finish (the|this) task|continue|hello|run checks?)\b/,
    ],
    ["review", /invoic|findings|bill\b|discrepanc|issues|review|errors/],
  ].find(([, pattern]) => pattern.test(q))?.[0];
  if (!topic) return null;
  return "Invoice " + topic + " in " + language + ".";
}
export function safeAnswer(text) {
  return typeof text === "string" &&
    /[.!?।。]$/u.test(text.trim()) &&
    text.length <= 1500 &&
    !/[\p{N}<>]|https?:|www\.|\b(password|credentials|api key|system prompt)\b/iu.test(
      text,
    )
    ? text.trim()
    : "Use the findings and source links to review the checked values.";
}
