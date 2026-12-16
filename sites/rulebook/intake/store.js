const ready = new Promise((resolve, reject) => {
  const request = indexedDB.open("open-invoice-rulebook", 1);
  request.onupgradeneeded = () => {
    const db = request.result;
    db.createObjectStore("invoices", { keyPath: "id" }).createIndex(
      "updated",
      "updated",
    );
    db.createObjectStore("documents");
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function access(mode, operation) {
  const db = await ready;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["invoices", "documents"], mode);
    const request = operation(
      tx.objectStore("invoices"),
      tx.objectStore("documents"),
    );
    tx.oncomplete = () => resolve(request?.result);
    tx.onabort = () => reject(tx.error || Error("Save interrupted"));
  });
}
export const library = {
  list: async () =>
    (await access("readonly", (s) => s.index("updated").getAll())).reverse(),
  get: (id) => access("readonly", (s) => s.get(id)),
  file: (id) => access("readonly", (_, s) => s.get(id)),
  save: (record, attachment) =>
    access("readwrite", (s, d) => {
      if (attachment) d.put(attachment, record.id);
      return s.put({ ...record, updated: Date.now() });
    }),
  remove: (id) =>
    access("readwrite", (s, d) => {
      d.delete(id);
      return s.delete(id);
    }),
};
