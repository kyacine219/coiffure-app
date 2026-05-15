const fs = require("fs");

let filePath = "";
let chain = Promise.resolve();

function runExclusive(fn) {
  const p = chain.then(fn);
  chain = p.catch(() => {});
  return p;
}

function ensureFile() {
  if (!filePath) throw new Error("Services store not initialized");
  if (!fs.existsSync(filePath)) {
    const initial = { services: [], nextId: 1 };
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), "utf8");
  }
}

function readStore() {
  ensureFile();
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(raw);
    if (!Array.isArray(data.services)) data.services = [];
    if (typeof data.nextId !== "number" || data.nextId < 1) {
      const maxId = data.services.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
      data.nextId = maxId + 1;
    }
    return data;
  } catch {
    return { services: [], nextId: 1 };
  }
}

function writeStore(data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function initServices(jsonFilePath) {
  filePath = jsonFilePath;
  ensureFile();
}

function listServices() {
  return runExclusive(() => {
    const data = readStore();
    return [...data.services].sort((a, b) => a.id - b.id);
  });
}

function createService({ name, price }) {
  return runExclusive(() => {
    const data = readStore();
    const id = data.nextId++;
    data.services.push({
      id,
      name: String(name || "").trim(),
      price: String(price || "").trim(),
    });
    writeStore(data);
    return { id };
  });
}

function updateService(id, { name, price }) {
  return runExclusive(() => {
    const data = readStore();
    const s = data.services.find((x) => x.id === id);
    if (!s) return { changes: 0 };
    if (name !== undefined) s.name = String(name).trim();
    if (price !== undefined) s.price = String(price).trim();
    writeStore(data);
    return { changes: 1 };
  });
}

function deleteService(id) {
  return runExclusive(() => {
    const data = readStore();
    const idx = data.services.findIndex((x) => x.id === id);
    if (idx === -1) return { changes: 0 };
    data.services.splice(idx, 1);
    writeStore(data);
    return { changes: 1 };
  });
}

module.exports = {
  initServices,
  listServices,
  createService,
  updateService,
  deleteService,
};
