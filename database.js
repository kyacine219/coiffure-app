const fs = require("fs");

/** @typedef {{ id: number, clientName: string, phone: string, appointmentDate: string, appointmentTime: string, message: string | null, status: string, createdAt: string, adminNote: string | null }} Booking */

let filePath = "";

/** Serialize all reads/writes so concurrent requests cannot corrupt the JSON file. */
let chain = Promise.resolve();

function runExclusive(fn) {
  const p = chain.then(fn);
  chain = p.catch(() => {});
  return p;
}

function ensureFile() {
  if (!filePath) throw new Error("Database not initialized");
  if (!fs.existsSync(filePath)) {
    const initial = { bookings: [], nextId: 1 };
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), "utf8");
  }
}

function readStore() {
  ensureFile();
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(raw);
    if (!Array.isArray(data.bookings)) data.bookings = [];
    if (typeof data.nextId !== "number" || data.nextId < 1) {
      const maxId = data.bookings.reduce((m, b) => Math.max(m, Number(b.id) || 0), 0);
      data.nextId = maxId + 1;
    }
    for (const b of data.bookings) {
      if (b.adminNote === undefined) b.adminNote = null;
    }
    return data;
  } catch {
    return { bookings: [], nextId: 1 };
  }
}

function writeStore(data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function initDb(jsonFilePath) {
  filePath = jsonFilePath;
  ensureFile();
}

function slotTakenInData(data, appointmentDate, appointmentTime) {
  return data.bookings.some(
    (b) =>
      b.appointmentDate === appointmentDate &&
      b.appointmentTime === appointmentTime &&
      (b.status === "pending" || b.status === "approved")
  );
}

function slotTakenByOther(data, appointmentDate, appointmentTime, excludeId) {
  return data.bookings.some(
    (b) =>
      b.id !== excludeId &&
      b.appointmentDate === appointmentDate &&
      b.appointmentTime === appointmentTime &&
      (b.status === "pending" || b.status === "approved")
  );
}

function createBooking({ clientName, phone, appointmentDate, appointmentTime, message }) {
  return runExclusive(() => {
    const data = readStore();
    if (slotTakenInData(data, appointmentDate, appointmentTime)) {
      const err = new Error("Slot already taken");
      err.code = "SLOT_TAKEN";
      throw err;
    }
    const id = data.nextId++;
    const createdAt = new Date().toISOString();
    data.bookings.push({
      id,
      clientName: String(clientName).trim(),
      phone: String(phone).trim(),
      appointmentDate,
      appointmentTime,
      message: message ? String(message).trim() : null,
      status: "pending",
      createdAt,
      adminNote: null,
    });
    writeStore(data);
    return { id };
  });
}

function listBookings() {
  return runExclusive(() => {
    const data = readStore();
    const sorted = [...data.bookings].sort((a, b) => {
      if (a.appointmentDate !== b.appointmentDate) return a.appointmentDate.localeCompare(b.appointmentDate);
      if (a.appointmentTime !== b.appointmentTime) return a.appointmentTime.localeCompare(b.appointmentTime);
      return a.id - b.id;
    });
    return sorted.map((b) => ({ ...b }));
  });
}

function updateBooking(id, { status, adminNote } = {}) {
  return runExclusive(() => {
    const data = readStore();
    const b = data.bookings.find((x) => x.id === id);
    if (!b) return { changes: 0 };
    if (status !== undefined) {
      if (status !== "pending" && status !== "approved" && status !== "rejected") {
        const err = new Error("Invalid status");
        err.code = "INVALID_STATUS";
        throw err;
      }
      if ((status === "approved" || status === "pending") && slotTakenByOther(data, b.appointmentDate, b.appointmentTime, id)) {
        const err = new Error("Slot already taken");
        err.code = "SLOT_TAKEN";
        throw err;
      }
      b.status = status;
    }
    if (adminNote !== undefined) {
      if (adminNote === null || adminNote === "") {
        b.adminNote = null;
      } else {
        b.adminNote = String(adminNote).trim().slice(0, 2000);
      }
    }
    writeStore(data);
    return { changes: 1 };
  });
}

function updateBookingStatus(id, status) {
  return updateBooking(id, { status });
}

function getTakenSlotsForDate(appointmentDate) {
  return runExclusive(() => {
    const data = readStore();
    const set = new Set();
    for (const b of data.bookings) {
      if (b.appointmentDate === appointmentDate && (b.status === "pending" || b.status === "approved")) {
        set.add(b.appointmentTime);
      }
    }
    return set;
  });
}

module.exports = {
  initDb,
  createBooking,
  listBookings,
  updateBookingStatus,
  updateBooking,
  getTakenSlotsForDate,
};
