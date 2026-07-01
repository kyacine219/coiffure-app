(function () {
  "use strict";

  const path = window.location.pathname || "";

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function el(id) {
    return document.getElementById(id);
  }

  function showErr(node, msg) {
    if (!node) return;
    node.textContent = msg || "";
    node.classList.toggle("hidden", !msg);
  }

  function showMsg(node, msg, kind) {
    if (!node) return;
    node.textContent = msg || "";
    node.classList.toggle("hidden", !msg);
    node.classList.remove("alert-error", "alert-success");
    if (msg) node.classList.add(kind === "error" ? "alert-error" : "alert-success");
  }

  async function fetchJSON(url, options) {
    const res = await fetch(url, options);
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    if (!res.ok) {
      const err = (data && data.error) || res.statusText || "Request failed";
      throw new Error(err);
    }
    return data;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function waDigits(phone) {
    let d = String(phone || "").replace(/\D/g, "");
    if (d.startsWith("0") && (d.length === 9 || d.length === 10)) {
      d = "213" + d.replace(/^0+/, "");
    }
    return d;
  }

  function buildWhatsAppUrl(name, phone, date, time) {
    const digits = waDigits(phone);
    if (!digits) return "";
    const msg =
      "Bonjour " +
      String(name).trim() +
      ", concernant votre rendez-vous du " +
      date +
      " à " +
      time +
      " — pouvez-vous me confirmer votre disponibilité ? Merci.";
    return "https://wa.me/" + digits + "?text=" + encodeURIComponent(msg);
  }

  function setupReveal() {
    const nodes = document.querySelectorAll(".reveal");
    if (!nodes.length || !("IntersectionObserver" in window)) {
      nodes.forEach(function (n) {
        n.classList.add("is-visible");
      });
      return;
    }
    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("is-visible");
            io.unobserve(en.target);
          }
        });
      },
      { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    nodes.forEach(function (n) {
      io.observe(n);
    });
  }

  /* ---------- Booking page ---------- */
  if (path === "/" || path.endsWith("/index.html")) {
    const form = el("bookingForm");
    const alertBox = el("bookingAlert");
    const successBox = el("bookingSuccess");
    const dateInput = el("appointmentDate");
    const timeSelect = el("appointmentTime");
    const submitBtn = el("submitBtn");
    const closedBanner = el("closedBanner");
    const fieldset = el("bookingFieldset");
    const shopBadge = el("shopStatusBadge");
    const servicesList = el("servicesList");
    const servicesEmpty = el("servicesEmpty");

    el("year").textContent = String(new Date().getFullYear());

    dateInput.min = todayISO();

    let shopOpen = true;

    function applyShopClosedUI(open) {
      shopOpen = open !== false;
      if (shopOpen) {
        closedBanner.classList.add("hidden");
        fieldset.disabled = false;
        shopBadge.textContent = "Ouvert 🟢";
        shopBadge.classList.remove("status-badge--closed");
        shopBadge.classList.add("status-badge--open");
      } else {
        closedBanner.classList.remove("hidden");
        fieldset.disabled = true;
        shopBadge.textContent = "Fermé 🔴";
        shopBadge.classList.remove("status-badge--open");
        shopBadge.classList.add("status-badge--closed");
      }
    }

    function renderSocialFooter(cfg) {
      const wrap = el("footerSocial");
      if (!wrap) return;
      wrap.innerHTML = "";
      const items = [
        { key: "instagram", label: "Instagram", icon: "ig" },
        { key: "facebook", label: "Facebook", icon: "fb" },
        { key: "tiktok", label: "TikTok", icon: "tt" },
      ];
      items.forEach(function (it) {
        const u = cfg[it.key];
        if (!u || !String(u).trim()) return;
        const a = document.createElement("a");
        a.href = u;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.className = "icon-social icon-social--" + it.icon;
        a.setAttribute("aria-label", it.label);
        a.textContent = it.label.charAt(0);
        wrap.appendChild(a);
      });
    }

    async function loadConfigUI() {
      const { data: row, error } = await window.supabaseClient
        .from('shop_config')
        .select('*')
        .single();
      if (error) throw error;
      const cfg = {
        salonName: row.salon_name,
        address: row.address,
        ...(row.working_hours || {}),
        ...(row.social_links || {}),
      };
      el("salonName").textContent = cfg.salonName || "Coiffure Rendez-Vous";
      const hq = el("heroQuote");
      const q = cfg.quoteOfTheDay && String(cfg.quoteOfTheDay).trim();
      if (q) {
        hq.textContent = q;
        hq.classList.remove("hidden");
      } else {
        hq.textContent = "";
        hq.classList.add("hidden");
      }
      el("aboutText").textContent = cfg.aboutText || "";
      el("footerSalonName").textContent = cfg.salonName || "Coiffure Rendez-Vous";
      el("footerSalonCopy").textContent = cfg.salonName || "Coiffure Rendez-Vous";
      el("footerAddress").textContent = cfg.address || "";
      const phone = cfg.phone || "";
      const phoneLink = el("footerPhoneLink");
      phoneLink.textContent = phone;
      phoneLink.href = phone ? "tel:" + String(phone).replace(/\s+/g, "") : "#";

      const mapsWrap = el("footerMapsWrap");
      const mapsLink = el("footerMapsLink");
      const gm = cfg.googleMaps && String(cfg.googleMaps).trim();
      if (gm) {
        mapsWrap.classList.remove("hidden");
        mapsLink.href = gm;
      } else {
        mapsWrap.classList.add("hidden");
      }

      applyShopClosedUI(cfg.shopOpen !== false);

      renderSocialFooter({
        instagram: cfg.instagram,
        facebook: cfg.facebook,
        tiktok: cfg.tiktok,
      });
    }

    async function loadServicesUI() {
      try {
        const { data: list, error } = await window.supabaseClient
          .from('services')
          .select('*');
        if (error) throw error;
        servicesList.innerHTML = "";
        if (!list || list.length === 0) {
          servicesEmpty.classList.remove("hidden");
          return;
        }
        servicesEmpty.classList.add("hidden");
        list.forEach(function (s) {
          const li = document.createElement("li");
          li.className = "price-list__item";
          li.innerHTML =
            '<span class="price-list__name">' +
            escapeHtml(s.name) +
            '</span><span class="price-list__dots" aria-hidden="true"></span><span class="price-list__price">' +
            escapeHtml(s.price) +
            "</span>";
          servicesList.appendChild(li);
        });
      } catch (e) {
        servicesEmpty.classList.remove("hidden");
        servicesEmpty.textContent = "Impossible de charger les services.";
      }
    }

    async function loadSlotsForDate(isoDate) {
      timeSelect.innerHTML = "";
      if (!isoDate) {
        timeSelect.disabled = true;
        timeSelect.appendChild(new Option("Choisissez d'abord une date", ""));
        return;
      }
      timeSelect.disabled = true;
      timeSelect.appendChild(new Option("Chargement...", ""));
      try {
        const data = await fetchJSON("/api/slots?date=" + encodeURIComponent(isoDate));
        timeSelect.innerHTML = "";
        if (!data.slots || data.slots.length === 0) {
          timeSelect.appendChild(new Option("Aucun créneau libre ce jour", ""));
          timeSelect.disabled = true;
          return;
        }
        timeSelect.appendChild(new Option("Choisir une heure", ""));
        data.slots.forEach(function (t) {
          timeSelect.appendChild(new Option(t, t));
        });
        timeSelect.disabled = !shopOpen;
      } catch (e) {
        timeSelect.innerHTML = "";
        timeSelect.appendChild(new Option("Erreur de chargement", ""));
        timeSelect.disabled = true;
        showErr(alertBox, e.message);
      }
    }

    dateInput.addEventListener("change", function () {
      showErr(alertBox, "");
      successBox.classList.add("hidden");
      loadSlotsForDate(dateInput.value);
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      if (!shopOpen) return;
      showErr(alertBox, "");
      successBox.classList.add("hidden");
      submitBtn.disabled = true;
      try {
        const { error } = await window.supabaseClient
          .from('bookings')
          .insert([{
            full_name: el("clientName").value,
            phone: el("phone").value,
            date: el("appointmentDate").value,
            time: el("appointmentTime").value,
            message: el("message").value || null,
          }]);
        if (error) throw error;
        form.reset();
        dateInput.min = todayISO();
        timeSelect.innerHTML = "";
        timeSelect.appendChild(new Option("Choisissez d'abord une date", ""));
        timeSelect.disabled = true;
        successBox.classList.remove("hidden");
      } catch (e) {
        showErr(alertBox, e.message);
      } finally {
        submitBtn.disabled = false;
      }
    });

    setupReveal();
    Promise.all([loadConfigUI(), loadServicesUI()]).catch(function (e) {
      showErr(alertBox, e.message);
    });
  }

  /* ---------- Admin dashboard ---------- */
  if (path === "/admin" || path.endsWith("/admin.html")) {
    const authSection = el("authSection");
    const dashSection = el("dashboardSection");
    const authForm = el("adminAuthForm");
    const authErr = el("authError");
    const emailInput = el("adminEmail");
    const pwInput = el("adminPassword");
    const logoutBtn = el("logoutBtn");
    const adminAlert = el("adminAlert");
    const tbody = el("bookingsBody");
    const emptyState = el("emptyState");
    const refreshBtn = el("refreshBtn");

    let filter = "all";
    let rows = [];

    function adminHeaders() {
      return { "X-Admin-Password": "supabase-auth" };
    }

    function showDashboard() {
      authSection.classList.add("hidden");
      dashSection.classList.remove("hidden");
      logoutBtn.classList.remove("hidden");
    }

    function showLogin() {
      authSection.classList.remove("hidden");
      dashSection.classList.add("hidden");
      logoutBtn.classList.add("hidden");
    }

    async function verifyAndEnter(email, password) {
      const { error } = await window.supabaseClient.auth.signInWithPassword({
        email: email,
        password: password,
      });
      if (error) throw error;
      showDashboard();
      await refreshList();
      await loadSettingsForm();
      await refreshServicesAdmin();
    }

    authForm.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      showErr(authErr, "");
      const email = emailInput.value;
      const password = pwInput.value;
      try {
        await verifyAndEnter(email, password);
      } catch (e) {
        showErr(authErr, "Email ou mot de passe incorrect.");
      }
    });

    logoutBtn.addEventListener("click", async function () {
      try {
        await window.supabaseClient.auth.signOut();
      } catch (_) {
        // proceed even if signOut fails
      }
      showLogin();
      rows = [];
    });

    document.querySelectorAll(".admin-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        const name = tab.getAttribute("data-tab");
        document.querySelectorAll(".admin-tab").forEach(function (t) {
          t.classList.toggle("is-active", t === tab);
        });
        el("panelBookings").classList.toggle("hidden", name !== "bookings");
        el("panelSettings").classList.toggle("hidden", name !== "settings");
        el("panelServices").classList.toggle("hidden", name !== "services");
      });
    });

    const shopToggleBtn = el("shopToggleBtn");
    const shopToggleLabel = el("shopToggleLabel");

    function syncShopToggle(cfg) {
      const open = cfg.shopOpen !== false;
      shopToggleBtn.setAttribute("aria-pressed", open ? "true" : "false");
      shopToggleLabel.textContent = open ? "Boutique OUVERTE 🟢" : "Boutique FERMÉE 🔴";
      shopToggleBtn.classList.toggle("is-closed", !open);
    }

    async function loadSettingsForm() {
      const { data: row, error } = await window.supabaseClient
        .from('shop_config')
        .select('*')
        .single();
      if (error) throw error;
      const cfg = {
        salonName: row.salon_name,
        address: row.address,
        ...(row.working_hours || {}),
        ...(row.social_links || {}),
      };
      el("setSalonName").value = cfg.salonName || "";
      el("setAddress").value = cfg.address || "";
      el("setPhone").value = cfg.phone || "";
      el("setInstagram").value = cfg.instagram || "";
      el("setFacebook").value = cfg.facebook || "";
      el("setTiktok").value = cfg.tiktok || "";
      el("setGoogleMaps").value = cfg.googleMaps || "";
      el("setQuote").value = cfg.quoteOfTheDay || "";
      el("setAbout").value = cfg.aboutText || "";
      syncShopToggle(cfg);
    }

    shopToggleBtn.addEventListener("click", async function () {
      showMsg(el("settingsMsg"), "", "success");
      try {
        const { data: row, error } = await window.supabaseClient
          .from('shop_config')
          .select('*')
          .single();
        if (error) throw error;
        const cfg = {
          ...(row.working_hours || {}),
          ...(row.social_links || {}),
        };
        const next = !(cfg.shopOpen !== false);
        const data = await fetchJSON("/admin/settings", {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, adminHeaders()),
          body: JSON.stringify({ shopOpen: next }),
        });
        syncShopToggle(data.config);
        showMsg(el("settingsMsg"), "État du salon enregistré.", "success");
      } catch (e) {
        showMsg(el("settingsMsg"), e.message, "error");
      }
    });

    el("settingsForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const body = {
        salonName: el("setSalonName").value,
        address: el("setAddress").value,
        phone: el("setPhone").value,
        instagram: el("setInstagram").value,
        facebook: el("setFacebook").value,
        tiktok: el("setTiktok").value,
        googleMaps: el("setGoogleMaps").value,
        quoteOfTheDay: el("setQuote").value,
        aboutText: el("setAbout").value,
      };
      try {
        const data = await fetchJSON("/admin/settings", {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, adminHeaders()),
          body: JSON.stringify(body),
        });
        syncShopToggle(data.config);
        showMsg(el("settingsMsg"), "Paramètres enregistrés.", "success");
      } catch (e) {
        showMsg(el("settingsMsg"), e.message, "error");
      }
    });

    async function refreshServicesAdmin() {
      const listEl = el("adminServicesList");
      const emptyEl = el("adminServicesEmpty");
      showMsg(el("servicesAdminMsg"), "", "success");
      try {
        const { data: list, error } = await window.supabaseClient
          .from('services')
          .select('*');
        if (error) throw error;
        listEl.innerHTML = "";
        if (!list.length) {
          emptyEl.classList.remove("hidden");
          return;
        }
        emptyEl.classList.add("hidden");
        list.forEach(function (s) {
          const li = document.createElement("li");
          li.className = "admin-service-row";
          li.innerHTML =
            '<div class="admin-service-row__main">' +
            "<strong>" +
            escapeHtml(s.name) +
            "</strong> — " +
            escapeHtml(s.price) +
            "</div>" +
            '<div class="admin-service-row__actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-svc-edit="' +
            s.id +
            '">Modifier</button> ' +
            '<button type="button" class="btn btn-sm btn-reject" data-svc-del="' +
            s.id +
            '">Supprimer</button>' +
            "</div>";
          listEl.appendChild(li);
        });
        listEl.querySelectorAll("[data-svc-edit]").forEach(function (btn) {
          btn.addEventListener("click", onEditService);
        });
        listEl.querySelectorAll("[data-svc-del]").forEach(function (btn) {
          btn.addEventListener("click", onDeleteService);
        });
      } catch (e) {
        emptyEl.classList.remove("hidden");
      }
    }

    async function onEditService(ev) {
      const id = Number(ev.currentTarget.getAttribute("data-svc-edit"));
      const row = ev.currentTarget.closest(".admin-service-row");
      const main = row && row.querySelector(".admin-service-row__main");
      if (!main) return;
      const strong = main.querySelector("strong");
      const text = main.childNodes;
      const pricePart = main.textContent.split("—");
      const currentName = strong ? strong.textContent : "";
      const currentPrice = (pricePart[1] || "").trim();
      const name = window.prompt("Nom du service", currentName);
      if (name === null) return;
      const price = window.prompt("Prix", currentPrice);
      if (price === null) return;
      try {
        const { error } = await window.supabaseClient
          .from('services')
          .update({ name: name, price: price })
          .eq('id', id);
        if (error) throw error;
        showMsg(el("servicesAdminMsg"), "Service mis à jour.", "success");
        await refreshServicesAdmin();
      } catch (e) {
        showMsg(el("servicesAdminMsg"), e.message, "error");
      }
    }

    async function onDeleteService(ev) {
      const id = Number(ev.currentTarget.getAttribute("data-svc-del"));
      if (!window.confirm("Supprimer ce service ?")) return;
      try {
        const { error } = await window.supabaseClient
          .from('services')
          .delete()
          .eq('id', id);
        if (error) throw error;
        showMsg(el("servicesAdminMsg"), "Service supprimé.", "success");
        await refreshServicesAdmin();
      } catch (e) {
        showMsg(el("servicesAdminMsg"), e.message, "error");
      }
    }

    el("serviceAddForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const name = el("svcName").value;
      const price = el("svcPrice").value;
      try {
        const { error } = await window.supabaseClient
          .from('services')
          .insert([{ name: name, price: price }]);
        if (error) throw error;
        el("svcName").value = "";
        el("svcPrice").value = "";
        showMsg(el("servicesAdminMsg"), "Service ajouté.", "success");
        await refreshServicesAdmin();
      } catch (e) {
        showMsg(el("servicesAdminMsg"), e.message, "error");
      }
    });

    function statusLabel(s) {
      if (s === "pending") return "En attente";
      if (s === "approved") return "Approuvé";
      if (s === "rejected") return "Refusé";
      return s;
    }

    function rowClass(status) {
      if (status === "approved") return "row-approved";
      if (status === "rejected") return "row-rejected";
      return "";
    }

    async function patchBooking(id, body) {
      const updates = {};
      if (body.status !== undefined) updates.status = body.status;
      if (body.adminNote !== undefined) updates.admin_note = body.adminNote;
      const { error } = await window.supabaseClient
        .from('bookings')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
      await refreshList();
    }

    function renderTable() {
      const list =
        filter === "all"
          ? rows
          : rows.filter(function (r) {
              return r.status === filter;
            });
      tbody.innerHTML = "";
      if (list.length === 0) {
        emptyState.classList.remove("hidden");
        return;
      }
      emptyState.classList.add("hidden");
      list.forEach(function (r) {
        const tr = document.createElement("tr");
        tr.className = rowClass(r.status);
        const msg = r.message ? String(r.message) : "—";
        const note = r.adminNote != null && String(r.adminNote).trim() ? String(r.adminNote) : "";
        const phoneTrim = String(r.phone || "").trim();
        const waUrl = phoneTrim ? buildWhatsAppUrl(r.clientName, r.phone, r.appointmentDate, r.appointmentTime) : "";

        const statusSelect =
          '<label class="sr-only" for="st-' +
          r.id +
          '">Changer le statut</label>' +
          '<select id="st-' +
          r.id +
          '" class="select-status" data-id="' +
          r.id +
          '" data-prev="' +
          escapeHtml(r.status) +
          '">' +
          ["pending", "approved", "rejected"]
            .map(function (st) {
              return (
                "<option value=\"" +
                st +
                "\"" +
                (r.status === st ? " selected" : "") +
                ">" +
                escapeHtml(statusLabel(st)) +
                "</option>"
              );
            })
            .join("") +
          "</select>";

        const waBtn = waUrl
          ? '<a class="btn btn-sm btn-wa" href="' +
            escapeHtml(waUrl) +
            '" target="_blank" rel="noopener noreferrer">WhatsApp</a>'
          : '<span class="text-muted">—</span>';

        const pendingActions =
          r.status === "pending"
            ? '<div class="action-stack">' +
              '<label class="mini-label">Note interne</label>' +
              '<textarea class="note-input" rows="2" data-note-for="' +
              r.id +
              '" placeholder="Optionnel">' +
              escapeHtml(note) +
              "</textarea>" +
              '<div class="btn-row">' +
              '<button type="button" class="btn btn-sm btn-approve" data-action="approve" data-id="' +
              r.id +
              '">✅ Approuver</button>' +
              '<button type="button" class="btn btn-sm btn-reject" data-action="reject" data-id="' +
              r.id +
              '">❌ Refuser</button>' +
              "</div>" +
              "</div>"
            : '<div class="action-stack">' +
              '<label class="mini-label">Note interne</label>' +
              '<textarea class="note-input" rows="2" data-note-only="' +
              r.id +
              '" placeholder="Visible admin uniquement">' +
              escapeHtml(note) +
              "</textarea>" +
              '<button type="button" class="btn btn-sm btn-ghost" data-save-note="' +
              r.id +
              '">Enregistrer la note</button>' +
              "</div>";

        tr.innerHTML =
          "<td data-label=\"Client\">" +
          escapeHtml(r.clientName) +
          "</td>" +
          "<td data-label=\"Téléphone\">" +
          escapeHtml(r.phone) +
          "</td>" +
          "<td data-label=\"Date\">" +
          escapeHtml(r.appointmentDate) +
          "</td>" +
          "<td data-label=\"Heure\">" +
          escapeHtml(r.appointmentTime) +
          "</td>" +
          "<td data-label=\"Message\">" +
          escapeHtml(msg) +
          "</td>" +
          "<td data-label=\"Note admin\" class=\"cell-note\">" +
          (note ? "<span class=\"note-preview\">" + escapeHtml(note) + "</span>" : "—") +
          "</td>" +
          "<td data-label=\"Statut\"><span class=\"badge badge-" +
          escapeHtml(r.status) +
          "\">" +
          escapeHtml(statusLabel(r.status)) +
          "</span><div class=\"status-wrap\">" +
          statusSelect +
          "</div></td>" +
          "<td class=\"cell-actions\" data-label=\"Actions\"><div class=\"action-cell\">" +
          waBtn +
          pendingActions +
          "</div></td>";
        tbody.appendChild(tr);
      });

      tbody.querySelectorAll("[data-action]").forEach(function (btn) {
        btn.addEventListener("click", onApproveRejectClick);
      });
      tbody.querySelectorAll("[data-save-note]").forEach(function (btn) {
        btn.addEventListener("click", onSaveNoteClick);
      });
      tbody.querySelectorAll(".select-status").forEach(function (sel) {
        sel.addEventListener("change", onStatusChange);
      });
    }

    function noteValueForBooking(id) {
      const ta = tbody.querySelector("[data-note-for=\"" + id + "\"]") || tbody.querySelector("[data-note-only=\"" + id + "\"]");
      return ta ? ta.value : "";
    }

    async function onApproveRejectClick(ev) {
      const btn = ev.currentTarget;
      const id = Number(btn.getAttribute("data-id"));
      const action = btn.getAttribute("data-action");
      const status = action === "approve" ? "approved" : "rejected";
      const adminNote = noteValueForBooking(id);
      showErr(adminAlert, "");
      btn.disabled = true;
      try {
        await patchBooking(id, { status: status, adminNote: adminNote });
      } catch (e) {
        showErr(adminAlert, e.message);
      } finally {
        btn.disabled = false;
      }
    }

    async function onSaveNoteClick(ev) {
      const id = Number(ev.currentTarget.getAttribute("data-save-note"));
      const adminNote = noteValueForBooking(id);
      showErr(adminAlert, "");
      try {
        await patchBooking(id, { adminNote: adminNote });
      } catch (e) {
        showErr(adminAlert, e.message);
      }
    }

    async function onStatusChange(ev) {
      const sel = ev.currentTarget;
      const id = Number(sel.getAttribute("data-id"));
      const prev = sel.getAttribute("data-prev");
      const status = sel.value;
      showErr(adminAlert, "");
      try {
        await patchBooking(id, { status: status });
      } catch (e) {
        showErr(adminAlert, e.message);
        sel.value = prev;
      }
    }

    document.querySelectorAll(".btn-filter").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".btn-filter").forEach(function (x) {
          x.classList.remove("is-active");
        });
        b.classList.add("is-active");
        filter = b.getAttribute("data-filter") || "all";
        renderTable();
      });
    });

    async function refreshList() {
      showErr(adminAlert, "");
      try {
        const { data: bookings, error } = await window.supabaseClient
          .from('bookings')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        rows = (bookings || []).map(function (b) {
          return {
            id: b.id,
            clientName: b.full_name,
            phone: b.phone,
            appointmentDate: b.date,
            appointmentTime: b.time,
            message: b.message,
            status: b.status,
            adminNote: b.admin_note,
          };
        });
        renderTable();
      } catch (e) {
        dashSection.classList.add("hidden");
        authSection.classList.remove("hidden");
        showErr(authErr, "Session expirée ou mot de passe incorrect.");
      }
    }

    refreshBtn.addEventListener("click", function () {
      refreshList();
      loadSettingsForm().catch(function () {});
      refreshServicesAdmin();
    });

    (async function boot() {
      const { data: sessionData } = await window.supabaseClient.auth.getSession();
      if (sessionData && sessionData.session) {
        showDashboard();
        try {
          await refreshList();
          await loadSettingsForm();
          await refreshServicesAdmin();
        } catch (_) {
          showLogin();
        }
      } else {
        showLogin();
      }
    })();
  }
})();
