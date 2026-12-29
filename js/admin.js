/* ==========================================================================
   Rova Events — 5-Tab CMS Admin Control Panel with Multi-Event Manager
   ========================================================================== */
(function initAdminPanel() {
  let adminPassword = sessionStorage.getItem("rova_admin_pwd") || "";
  let draftFeaturedId = "";

  const loginCard = document.getElementById("admin-login-card");
  const workspace = document.getElementById("admin-workspace");
  const loginForm = document.getElementById("admin-login-form");
  const loginBtn = document.getElementById("admin-login-btn");

  document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".admin-tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".admin-panel-tab").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.atab)?.classList.add("active");
    });
  });

  if (adminPassword) openDashboard();

  // Password verified server-side on Google Apps Script (never hardcoded in frontend)
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pwd = document.getElementById("admin-pwd").value.trim();
    if (!pwd) return;

    loginBtn.disabled = true;
    loginBtn.textContent = "Verifying...";
    try {
      const res = await fetch(window.ROVA_APP.scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "verifyAdmin", password: pwd })
      });
      const data = await res.json();
      if (data.status === "success") {
        adminPassword = pwd;
        sessionStorage.setItem("rova_admin_pwd", adminPassword);
        window.ROVA_APP.showToast("Admin verified!");
        openDashboard();
      } else {
        window.ROVA_APP.showToast(data.message || "Incorrect admin password.");
      }
    } catch (err) {
      window.ROVA_APP.showToast("Could not connect to Apps Script backend.");
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Unlock Panel";
    }
  });

  document.getElementById("admin-lock-btn").addEventListener("click", () => {
    sessionStorage.removeItem("rova_admin_pwd");
    adminPassword = "";
    workspace.classList.add("hidden");
    loginCard.classList.remove("hidden");
    document.getElementById("admin-pwd").value = "";
  });

  async function openDashboard() {
    loginCard.classList.add("hidden");
    workspace.classList.remove("hidden");
    const cfg = await window.ROVA_APP.loadLiveConfig();
    populateForm(cfg);
  }

  function updatePreview(inId, prevId) {
    const url = document.getElementById(inId)?.value.trim();
    const img = document.getElementById(prevId);
    if (!img) return;
    if (url) { img.src = url; img.classList.remove("hidden"); }
    else { img.classList.add("hidden"); }
  }

  function populateForm(c) {
    draftFeaturedId = c.featuredEventId || (c.events[0] && c.events[0].id);

    document.getElementById("a-bookingOpen").checked = Boolean(c.bookingOpen);
    document.getElementById("a-announcement").value = c.announcementBanner || "";
    document.getElementById("a-logoUrl").value = c.logoUrl || "";
    document.getElementById("a-heroHeadline").value = c.heroHeadline || "";
    document.getElementById("a-heroSubtitle").value = c.heroSubtitle || "";
    document.getElementById("a-heroBgUrl").value = c.heroBgUrl || "";

    const evEd = document.getElementById("a-events-editor");
    evEd.innerHTML = "";
    (c.events || []).forEach((ev) => appendEventCard(ev));

    ["bronze", "silver", "gold"].forEach((t) => {
      document.getElementById(`as-${t}-h`).value = c.sponsors[t]?.heading || "";
      document.getElementById(`as-${t}-b`).value = (c.sponsors[t]?.benefits || []).join("\n");
    });

    const faqEd = document.getElementById("a-faq-editor");
    faqEd.innerHTML = "";
    (c.faqs || []).forEach((f) => appendFaqRow(f));

    document.getElementById("a-upiId").value = c.upiId || "";
    document.getElementById("a-upiName").value = c.upiName || "";
    document.getElementById("a-qrUrl").value = c.qrUrl || "";
    document.getElementById("a-whatsapp").value = c.whatsapp || "";
    document.getElementById("a-email").value = c.email || "";
    document.getElementById("a-igHandle").value = c.instagramHandle || "";
    document.getElementById("a-igUrl").value = c.instagramUrl || "";

    updatePreview("a-logoUrl", "prev-logo");
    updatePreview("a-heroBgUrl", "prev-hero");
    updatePreview("a-qrUrl", "prev-qr");
  }

  [["a-logoUrl", "prev-logo"], ["a-heroBgUrl", "prev-hero"], ["a-qrUrl", "prev-qr"]].forEach(([i, p]) => {
    document.getElementById(i)?.addEventListener("input", () => updatePreview(i, p));
  });

  // Upload helper -> Google Drive (Rova_Site_Assets) via Code.gs
  async function uploadAssetToDrive(file, assetKey) {
    if (file.size > 4 * 1024 * 1024) throw new Error("Please select an image under 4 MB.");
    const base64 = await readFileBase64(file);
    const res = await fetch(window.ROVA_APP.scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "uploadAsset",
        password: adminPassword,
        assetKey,
        fileName: `${assetKey}_${Date.now()}_${file.name}`,
        mimeType: file.type || "image/jpeg",
        fileBase64: base64
      })
    });
    const data = await res.json();
    if (data.status === "success" && data.url) return data.url;
    throw new Error(data.message || "Drive upload failed.");
  }

  // Direct uploads for Logo, Hero BG, QR
  document.querySelectorAll(".asset-file").forEach((inp) => {
    inp.addEventListener("change", async () => {
      const f = inp.files[0];
      if (!f) return;
      const lbl = inp.closest(".upload-trigger");
      const orig = lbl ? lbl.childNodes[0].textContent : "";
      if (lbl) lbl.childNodes[0].textContent = "Uploading...";
      try {
        const url = await uploadAssetToDrive(f, inp.dataset.assetKey || "asset");
        document.getElementById(inp.dataset.target).value = url;
        updatePreview(inp.dataset.target, inp.dataset.preview);
        window.ROVA_APP.showToast("Uploaded to Google Drive & URL auto-filled!");
      } catch (err) {
        window.ROVA_APP.showToast(err.message);
      } finally {
        if (lbl) lbl.childNodes[0].textContent = orig;
        inp.value = "";
      }
    });
  });

  // Multi-Event Manager
  function refreshFeaturedBadges() {
    document.querySelectorAll("#a-events-editor .event-edit-card").forEach((card) => {
      const isFeat = card.dataset.eventId === draftFeaturedId;
      card.classList.toggle("is-featured", isFeat);
      const btn = card.querySelector(".set-featured-btn");
      if (btn) {
        btn.textContent = isFeat ? "★ Featured Hero Event" : "Set as Featured";
        btn.className = isFeat ? "btn btn-tertiary btn-sm set-featured-btn" : "btn btn-outline btn-sm set-featured-btn";
      }
    });
  }

  function appendEventCard(ev) {
    const card = document.createElement("div");
    card.className = "event-edit-card";
    card.dataset.eventId = ev.id;
    card.innerHTML = `
      <div class="event-edit-head">
        <strong class="ev-card-title" style="font-family:var(--font-serif);font-size:1.35rem;color:var(--primary);"></strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm set-featured-btn">Set as Featured</button>
          <button type="button" class="btn btn-danger btn-sm rm-event-btn">Remove Event</button>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Event Name</label><input type="text" class="input ev-name" /></div>
        <div class="form-group"><label>Category Tag</label><input type="text" class="input ev-cat" /></div>
        <div class="form-group full"><label>Date, Time & Venue Label</label><input type="text" class="input ev-date" /></div>
        <div class="form-group full"><label>Countdown Target (ISO 8601)</label><input type="text" class="input ev-iso" placeholder="2026-12-31T20:00:00+05:30" /></div>
        <div class="form-group full"><label>Short Event Description</label><textarea class="input ev-desc"></textarea></div>
      </div>
      <div class="upload-box">
        <label style="display:block;font-size:0.8rem;font-weight:600;color:var(--secondary-soft);margin-bottom:8px;">Event Poster Image</label>
        <div class="upload-row">
          <input type="text" class="input ev-poster" placeholder="Poster URL or upload to Drive" />
          <label class="upload-trigger">Upload Poster<input type="file" accept="image/*" class="ev-poster-file" /></label>
        </div>
        <img class="thumb-preview ev-poster-prev hidden" alt="Event Poster Preview" />
      </div>
      <div style="font-size:0.82rem;font-weight:700;color:var(--primary);margin:12px 0 8px;">Entry Only Passes (₹)</div>
      <div class="form-grid" style="grid-template-columns:repeat(3,1fr);">
        <div class="form-group"><label>Single</label><input type="number" class="input ev-p-es" min="0" /></div>
        <div class="form-group"><label>Couple</label><input type="number" class="input ev-p-ec" min="0" /></div>
        <div class="form-group"><label>Group of 4</label><input type="number" class="input ev-p-eg" min="0" /></div>
      </div>
      <div style="font-size:0.82rem;font-weight:700;color:var(--primary);margin:6px 0 8px;">Snacks + Unlimited Dinner Passes (₹)</div>
      <div class="form-grid" style="grid-template-columns:repeat(3,1fr);">
        <div class="form-group"><label>Single</label><input type="number" class="input ev-p-ds" min="0" /></div>
        <div class="form-group"><label>Couple</label><input type="number" class="input ev-p-dc" min="0" /></div>
        <div class="form-group"><label>Group of 4</label><input type="number" class="input ev-p-dg" min="0" /></div>
      </div>
    `;

    card.querySelector(".ev-card-title").textContent = ev.name || "New Event";
    card.querySelector(".ev-name").value = ev.name || "";
    card.querySelector(".ev-cat").value = ev.category || "";
    card.querySelector(".ev-date").value = ev.dateLabel || "";
    card.querySelector(".ev-iso").value = ev.countdownTarget || "";
    card.querySelector(".ev-desc").value = ev.description || "";
    card.querySelector(".ev-poster").value = ev.posterUrl || "";

    const prev = card.querySelector(".ev-poster-prev");
    if (ev.posterUrl) { prev.src = ev.posterUrl; prev.classList.remove("hidden"); }

    const p = ev.prices || {};
    card.querySelector(".ev-p-es").value = p.entry_single ?? 399;
    card.querySelector(".ev-p-ec").value = p.entry_couple ?? 699;
    card.querySelector(".ev-p-eg").value = p.entry_group4 ?? 1199;
    card.querySelector(".ev-p-ds").value = p.dinner_single ?? 1499;
    card.querySelector(".ev-p-dc").value = p.dinner_couple ?? 2799;
    card.querySelector(".ev-p-dg").value = p.dinner_group4 ?? 4499;

    card.querySelector(".ev-name").addEventListener("input", (e) => {
      card.querySelector(".ev-card-title").textContent = e.target.value.trim() || "Untitled Event";
    });

    card.querySelector(".ev-poster").addEventListener("input", (e) => {
      const val = e.target.value.trim();
      if (val) { prev.src = val; prev.classList.remove("hidden"); }
      else { prev.classList.add("hidden"); }
    });

    card.querySelector(".ev-poster-file").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const lbl = e.target.closest(".upload-trigger");
      const orig = lbl ? lbl.childNodes[0].textContent : "";
      if (lbl) lbl.childNodes[0].textContent = "Uploading...";
      try {
        const url = await uploadAssetToDrive(f, `poster_${ev.id}`);
        card.querySelector(".ev-poster").value = url;
        prev.src = url;
        prev.classList.remove("hidden");
        window.ROVA_APP.showToast("Event poster uploaded to Google Drive!");
      } catch (err) {
        window.ROVA_APP.showToast(err.message);
      } finally {
        if (lbl) lbl.childNodes[0].textContent = orig;
        e.target.value = "";
      }
    });

    card.querySelector(".set-featured-btn").addEventListener("click", () => {
      draftFeaturedId = ev.id;
      refreshFeaturedBadges();
      window.ROVA_APP.showToast("Marked as Featured Hero Event!");
    });

    card.querySelector(".rm-event-btn").addEventListener("click", () => {
      const all = document.querySelectorAll("#a-events-editor .event-edit-card");
      if (all.length <= 1) {
        window.ROVA_APP.showToast("At least 1 event must remain active.");
        return;
      }
      card.remove();
      if (draftFeaturedId === ev.id) {
        const first = document.querySelector("#a-events-editor .event-edit-card");
        if (first) draftFeaturedId = first.dataset.eventId;
        refreshFeaturedBadges();
      }
    });

    document.getElementById("a-events-editor").appendChild(card);
    refreshFeaturedBadges();
  }

  document.getElementById("a-add-event-btn").addEventListener("click", () => {
    appendEventCard({
      id: "evt_" + Date.now(),
      name: "New Upcoming Event",
      category: "Exclusive Edition",
      dateLabel: "Date TBD • 7:00 PM Onwards • Gorakhpur",
      countdownTarget: "2027-02-14T19:00:00+05:30",
      posterUrl: "assets/poster.jpg",
      description: "Curated Rova Events experience with live music, hospitality, and seamless UPI passes.",
      prices: { entry_single: 499, entry_couple: 899, entry_group4: 1599, dinner_single: 1499, dinner_couple: 2799, dinner_group4: 4499 }
    });
    window.ROVA_APP.showToast("New event card added! Fill details and click Publish Changes Live.");
  });

  // Dynamic FAQs
  function appendFaqRow(item) {
    const box = document.createElement("div");
    box.className = "faq-edit-card";
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:0.86rem;color:var(--primary);">FAQ Item</strong>
        <button type="button" class="btn btn-danger btn-sm rm-faq">Remove</button>
      </div>
      <div class="form-group"><label>Question</label><input type="text" class="input fq" /></div>
      <div class="form-group" style="margin-bottom:0;"><label>Answer</label><textarea class="input fa"></textarea></div>
    `;
    box.querySelector(".fq").value = item.q || "";
    box.querySelector(".fa").value = item.a || "";
    box.querySelector(".rm-faq").addEventListener("click", () => box.remove());
    document.getElementById("a-faq-editor").appendChild(box);
  }

  document.getElementById("a-add-faq").addEventListener("click", () => appendFaqRow({ q: "", a: "" }));

  // Publish All Changes to Google Sheet Config tab
  const saveBtn = document.getElementById("a-save-all");
  saveBtn.addEventListener("click", async () => {
    const lines = (id) => document.getElementById(id).value.split("\n").map((s) => s.trim()).filter(Boolean);

    const events = [];
    document.querySelectorAll("#a-events-editor .event-edit-card").forEach((card) => {
      events.push({
        id: card.dataset.eventId,
        name: card.querySelector(".ev-name").value.trim() || "Untitled Event",
        category: card.querySelector(".ev-cat").value.trim() || "Event",
        dateLabel: card.querySelector(".ev-date").value.trim(),
        countdownTarget: card.querySelector(".ev-iso").value.trim(),
        description: card.querySelector(".ev-desc").value.trim(),
        posterUrl: card.querySelector(".ev-poster").value.trim() || "assets/poster.jpg",
        prices: {
          entry_single: Number(card.querySelector(".ev-p-es").value) || 0,
          entry_couple: Number(card.querySelector(".ev-p-ec").value) || 0,
          entry_group4: Number(card.querySelector(".ev-p-eg").value) || 0,
          dinner_single: Number(card.querySelector(".ev-p-ds").value) || 0,
          dinner_couple: Number(card.querySelector(".ev-p-dc").value) || 0,
          dinner_group4: Number(card.querySelector(".ev-p-dg").value) || 0
        }
      });
    });

    const faqs = [];
    document.querySelectorAll("#a-faq-editor .faq-edit-card").forEach((card) => {
      const q = card.querySelector(".fq").value.trim();
      const a = card.querySelector(".fa").value.trim();
      if (q || a) faqs.push({ q, a });
    });

    const configPayload = {
      bookingOpen: document.getElementById("a-bookingOpen").checked,
      announcementBanner: document.getElementById("a-announcement").value.trim(),
      logoUrl: document.getElementById("a-logoUrl").value.trim() || "assets/logo.jpg",
      heroHeadline: document.getElementById("a-heroHeadline").value.trim(),
      heroSubtitle: document.getElementById("a-heroSubtitle").value.trim(),
      heroBgUrl: document.getElementById("a-heroBgUrl").value.trim() || "assets/hero.jpg",
      featuredEventId: events.some((e) => e.id === draftFeaturedId) ? draftFeaturedId : events[0].id,
      events,
      sponsors: {
        bronze: { heading: document.getElementById("as-bronze-h").value.trim(), benefits: lines("as-bronze-b") },
        silver: { heading: document.getElementById("as-silver-h").value.trim(), benefits: lines("as-silver-b") },
        gold: { heading: document.getElementById("as-gold-h").value.trim(), benefits: lines("as-gold-b") }
      },
      faqs,
      upiId: document.getElementById("a-upiId").value.trim(),
      upiName: document.getElementById("a-upiName").value.trim(),
      qrUrl: document.getElementById("a-qrUrl").value.trim() || "assets/qr.jpg",
      whatsapp: document.getElementById("a-whatsapp").value.trim(),
      email: document.getElementById("a-email").value.trim(),
      instagramHandle: document.getElementById("a-igHandle").value.trim(),
      instagramUrl: document.getElementById("a-igUrl").value.trim()
    };

    saveBtn.disabled = true;
    saveBtn.textContent = "Publishing...";
    try {
      const res = await fetch(window.ROVA_APP.scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "saveConfig", password: adminPassword, config: configPayload })
      });
      const data = await res.json();
      if (data.status === "success") {
        try { localStorage.setItem("rova_cached_live_config", JSON.stringify(configPayload)); } catch (e) {}
        window.ROVA_APP.showToast("All events & changes published live!");
      } else {
        throw new Error(data.message || "Failed to save config.");
      }
    } catch (err) {
      window.ROVA_APP.showToast(err.message || "Error publishing changes.");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Publish Changes Live";
    }
  });
})();

function readFileBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const idx = s.indexOf(",");
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    r.onerror = () => reject(new Error("File read failed."));
    r.readAsDataURL(file);
  });
}
