const express = require("express");
const fs = require("fs");
const path = require("path");
const db = require("./database");
const servicesStore = require("./services-store");

const ROOT = __dirname;
const CONFIG_PATH = path.join(ROOT, "config.json");
const BOOKINGS_PATH = path.join(ROOT, "bookings.json");
const SERVICES_PATH = path.join(ROOT, "services.json");
const PUBLIC_DIR = path.join(ROOT, "public");

const PORT = process.env.PORT || 3000;

function loadConfig() {
  const raw = fs.readFileSync(CONFIG_PATH, "utf8");
  return JSON.parse(raw);
}

function saveConfig(next) {
  const current = loadConfig();
  const merged = { ...current, ...next };
  if (typeof merged.adminPassword !== "string" || !merged.adminPassword) {
    merged.adminPassword = current.adminPassword;
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), "utf8");
}

function getPublicConfig(cfg) {
  const { adminPassword: _a, ...rest } = cfg;
  return rest;
}

function parseTimeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatMinutesToHHMM(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function buildSlotTimes(startHHMM, endHHMM, durationMinutes) {
  const startM = parseTimeToMinutes(startHHMM);
  const endM = parseTimeToMinutes(endHHMM);
  const slots = [];
  for (let cur = startM; cur + durationMinutes <= endM; cur += durationMinutes) {
    slots.push(formatMinutesToHHMM(cur));
  }
  return slots;
}

function adminAuth(req, res, cfg) {
  const pwd = req.headers["x-admin-password"];
  if (typeof pwd !== "string" || pwd !== cfg.adminPassword) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

function createApp() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/config", (_req, res) => {
    try {
      const cfg = loadConfig();
      res.json(getPublicConfig(cfg));
    } catch (e) {
      res.status(500).json({ error: "Could not load configuration" });
    }
  });

  app.get("/api/services", async (_req, res) => {
    try {
      const s = await servicesStore.listServices();
      res.json(s);
    } catch (e) {
      res.status(500).json({ error: "Could not load services" });
    }
  });

  app.get("/api/slots", async (req, res) => {
    try {
      const cfg = loadConfig();
      const date = req.query.date;
      if (!date || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: "Query parameter 'date' (YYYY-MM-DD) is required" });
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const chosen = new Date(date + "T12:00:00");
      if (chosen < today) {
        return res.json({
          date,
          slots: [],
          slotDurationMinutes: Number(cfg.slotDurationMinutes) || 30,
        });
      }
      const { start, end } = cfg.workingHours;
      const duration = Number(cfg.slotDurationMinutes) || 30;
      const all = buildSlotTimes(start, end, duration);
      const taken = await db.getTakenSlotsForDate(date);
      const available = all.filter((t) => !taken.has(t));
      res.json({ date, slots: available, slotDurationMinutes: duration });
    } catch (e) {
      res.status(500).json({ error: "Could not compute slots" });
    }
  });

  app.post("/api/bookings", async (req, res) => {
    try {
      const cfg = loadConfig();
      if (cfg.shopOpen === false) {
        return res.status(403).json({ error: "Le salon est fermé pour le moment. Les réservations ne sont pas possibles." });
      }
      const { clientName, phone, appointmentDate, appointmentTime, message } = req.body || {};

      if (!clientName || !String(clientName).trim()) {
        return res.status(400).json({ error: "Full name is required" });
      }
      if (!phone || !String(phone).trim()) {
        return res.status(400).json({ error: "Phone is required" });
      }
      if (!appointmentDate || !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)) {
        return res.status(400).json({ error: "Valid appointment date is required" });
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const chosen = new Date(appointmentDate + "T12:00:00");
      if (chosen < today) {
        return res.status(400).json({ error: "Past dates are not allowed" });
      }
      if (!appointmentTime || !/^\d{2}:\d{2}$/.test(appointmentTime)) {
        return res.status(400).json({ error: "Valid appointment time is required" });
      }

      const { start, end } = cfg.workingHours;
      const duration = Number(cfg.slotDurationMinutes) || 30;
      const validSlots = new Set(buildSlotTimes(start, end, duration));
      if (!validSlots.has(appointmentTime)) {
        return res.status(400).json({ error: "Invalid time slot" });
      }

      try {
        const created = await db.createBooking({
          clientName,
          phone,
          appointmentDate,
          appointmentTime,
          message,
        });
        res.status(201).json({ ok: true, id: created.id });
      } catch (err) {
        if (err && err.code === "SLOT_TAKEN") {
          return res.status(409).json({ error: "This slot is no longer available" });
        }
        throw err;
      }
    } catch (e) {
      res.status(500).json({ error: "Could not save booking" });
    }
  });

  app.get("/api/bookings", async (req, res) => {
    try {
      const cfg = loadConfig();
      if (!adminAuth(req, res, cfg)) return;
      const list = await db.listBookings();
      res.json(list);
    } catch (e) {
      res.status(500).json({ error: "Could not list bookings" });
    }
  });

  app.patch("/api/bookings/:id", async (req, res) => {
    try {
      const cfg = loadConfig();
      if (!adminAuth(req, res, cfg)) return;
      const id = Number(req.params.id);
      const body = req.body || {};
      const status = body.status;
      const hasStatus = status !== undefined;
      const hasNote = body.adminNote !== undefined;

      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "Invalid id" });
      }
      if (!hasStatus && !hasNote) {
        return res.status(400).json({ error: "Provide status and/or adminNote" });
      }
      if (hasStatus && status !== "pending" && status !== "approved" && status !== "rejected") {
        return res.status(400).json({ error: "status must be 'pending', 'approved', or 'rejected'" });
      }

      try {
        const patch = {};
        if (hasStatus) patch.status = status;
        if (hasNote) patch.adminNote = body.adminNote;
        const result = await db.updateBooking(id, patch);
        if (result.changes === 0) {
          return res.status(404).json({ error: "Booking not found" });
        }
        res.json({ ok: true });
      } catch (err) {
        if (err && err.code === "INVALID_STATUS") {
          return res.status(400).json({ error: err.message });
        }
        if (err && err.code === "SLOT_TAKEN") {
          return res.status(409).json({ error: "This slot is already taken by another booking" });
        }
        throw err;
      }
    } catch (e) {
      res.status(500).json({ error: "Could not update booking" });
    }
  });

  app.post("/admin/settings", (req, res) => {
    try {
      const cfg = loadConfig();
      if (!adminAuth(req, res, cfg)) return;
      const b = req.body || {};
      const updates = {};

      if (b.shopOpen !== undefined) {
        updates.shopOpen = Boolean(b.shopOpen);
      }
      if (b.salonName !== undefined) updates.salonName = String(b.salonName).trim() || cfg.salonName;
      if (b.address !== undefined) updates.address = String(b.address).trim();
      if (b.phone !== undefined) updates.phone = String(b.phone).trim();
      if (b.instagram !== undefined) updates.instagram = String(b.instagram).trim();
      if (b.facebook !== undefined) updates.facebook = String(b.facebook).trim();
      if (b.tiktok !== undefined) updates.tiktok = String(b.tiktok).trim();
      if (b.googleMaps !== undefined) updates.googleMaps = String(b.googleMaps).trim();
      if (b.quoteOfTheDay !== undefined) updates.quoteOfTheDay = String(b.quoteOfTheDay).trim();
      if (b.aboutText !== undefined) updates.aboutText = String(b.aboutText).trim();

      saveConfig(updates);
      res.json({ ok: true, config: getPublicConfig(loadConfig()) });
    } catch (e) {
      res.status(500).json({ error: "Could not save settings" });
    }
  });

  app.post("/admin/services", async (req, res) => {
    try {
      const cfg = loadConfig();
      if (!adminAuth(req, res, cfg)) return;
      const { name, price } = req.body || {};
      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: "Service name is required" });
      }
      if (price === undefined || price === null || !String(price).trim()) {
        return res.status(400).json({ error: "Price is required" });
      }
      const created = await servicesStore.createService({ name, price });
      res.status(201).json({ ok: true, id: created.id });
    } catch (e) {
      res.status(500).json({ error: "Could not create service" });
    }
  });

  app.put("/admin/services/:id", async (req, res) => {
    try {
      const cfg = loadConfig();
      if (!adminAuth(req, res, cfg)) return;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "Invalid id" });
      }
      const { name, price } = req.body || {};
      const result = await servicesStore.updateService(id, { name, price });
      if (result.changes === 0) {
        return res.status(404).json({ error: "Service not found" });
      }
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: "Could not update service" });
    }
  });

  app.delete("/admin/services/:id", async (req, res) => {
    try {
      const cfg = loadConfig();
      if (!adminAuth(req, res, cfg)) return;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "Invalid id" });
      }
      const result = await servicesStore.deleteService(id);
      if (result.changes === 0) {
        return res.status(404).json({ error: "Service not found" });
      }
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: "Could not delete service" });
    }
  });

  app.use(express.static(PUBLIC_DIR));

  app.get("/admin", (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, "admin.html"));
  });

  return app;
}

db.initDb(BOOKINGS_PATH);
servicesStore.initServices(SERVICES_PATH);
const app = createApp();
app.listen(PORT, () => {
  console.log(`Coiffure Rendez-Vous — http://localhost:${PORT}`);
  console.log(`Admin dashboard — http://localhost:${PORT}/admin`);
});
