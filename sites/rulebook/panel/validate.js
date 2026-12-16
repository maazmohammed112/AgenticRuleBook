export function validatePanel(proposal, results) {
  if (
    proposal?.panel !== "findings" ||
    Object.keys(proposal).length !== 2 ||
    !Array.isArray(proposal.rows) ||
    proposal.rows.length !== results.length
  )
    throw Error("Incomplete panel");
  const index = new Map(results.map((r) => [r.id, r]));
  return proposal.rows.map((id) => {
    const row = index.get(id);
    if (!row) throw Error("Unknown or duplicate result");
    index.delete(id);
    return row;
  });
}
