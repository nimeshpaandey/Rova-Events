/* ==========================================================================
   Rova Events — Multi-Event Ticket Booking & UPI Payment (book.html)
   ========================================================================== */
(async function initBookingPage() {
  const cfg = await window.ROVA_APP.loadLiveConfig();
  const fmt = window.ROVA_APP.formatINR;

  const logoEl = document.getElementById("site-logo");
  if (logoEl && cfg.logoUrl) logoEl.src = cfg.logoUrl;

  document.getElementById("book-upi-id").textContent = cfg.upiId;
  document.getElementById("book-upi-name").textContent = cfg.upiName;
  const qrImg = document.getElementById("book-qr-img");
  if (qrImg && cfg.qrUrl) qrImg.src = cfg.qrUrl;

  const waDigits = window.ROVA_APP.cleanWhatsAppDigits(cfg.whatsapp);
  const closedWa = document.getElementById("closed-wa-link");
  if (closedWa) { closedWa.href = `https://wa.me/${waDigits}`; closedWa.textContent = cfg.whatsapp; }

  const closedBanner = document.getElementById("book-closed-banner");
  const bookingForm = document.getElementById("booking-form");
  if (!cfg.bookingOpen) {
    closedBanner.classList.remove("hidden");
    bookingForm.querySelectorAll("input, select, button").forEach((el) => (el.disabled = true));
  }

  const params = new URLSearchParams(window.location.search);
  const initialEventId = params.get("event") || cfg.featuredEventId || cfg.events[0].id;
  const initialPassKey = params.get("pass") || "";

  const evSelect = document.getElementById("book-event-select");
  const passSelect = document.getElementById("book-pass-select");
  const qtyInput = document.getElementById("book-qty");
  const nameInput = document.getElementById("book-name");

  function getSelectedEvent() {
    return cfg.events.find((e) => e.id === evSelect.value) || cfg.events[0];
  }

  // Populate Event Selector
  evSelect.innerHTML = "";
  cfg.events.forEach((ev) => {
    const opt = document.createElement("option");
    opt.value = ev.id;
    opt.textContent = `${ev.name} (${ev.dateLabel})`;
    if (ev.id === initialEventId) opt.selected = true;
    evSelect.appendChild(opt);
  });

  function populatePassesForEvent(preselectKey) {
    const ev = getSelectedEvent();
    document.getElementById("book-title").textContent = ev.name;
    document.getElementById("book-subtitle").textContent = ev.dateLabel;
    document.getElementById("stub-event-label").textContent = ev.name;

    const p = ev.prices;
    const groups = [
      {
        label: "Entry Only Passes",
        items: [
          { key: "entry_single", value: "Entry Only - Single", text: `Single Entry — ${fmt(p.entry_single)}`, price: Number(p.entry_single) },
          { key: "entry_couple", value: "Entry Only - Couple", text: `Couple Entry — ${fmt(p.entry_couple)}`, price: Number(p.entry_couple) },
          { key: "entry_group4", value: "Entry Only - Family/Group of 4", text: `Family / Group of 4 — ${fmt(p.entry_group4)}`, price: Number(p.entry_group4) }
        ]
      },
      {
        label: "Snacks + Unlimited Dinner Passes",
        items: [
          { key: "dinner_single", value: "Snacks + Unlimited Dinner - Single", text: `Single (Snacks + Dinner) — ${fmt(p.dinner_single)}`, price: Number(p.dinner_single) },
          { key: "dinner_couple", value: "Snacks + Unlimited Dinner - Couple", text: `Couple (Snacks + Dinner) — ${fmt(p.dinner_couple)}`, price: Number(p.dinner_couple) },
          { key: "dinner_group4", value: "Snacks + Unlimited Dinner - Family/Group of 4", text: `Family / Group of 4 (Snacks + Dinner) — ${fmt(p.dinner_group4)}`, price: Number(p.dinner_group4) }
        ]
      }
    ];

    passSelect.innerHTML = "";
    groups.forEach((g) => {
      const og = document.createElement("optgroup");
      og.label = g.label;
      g.items.forEach((it) => {
        const opt = document.createElement("option");
        opt.value = it.value;
        opt.textContent = it.text;
        opt.dataset.price = it.price;
        if (preselectKey && preselectKey === it.key) opt.selected = true;
        og.appendChild(opt);
      });
      passSelect.appendChild(og);
    });
    updateStub();
  }

  function updateStub() {
    const ev = getSelectedEvent();
    const opt = passSelect.options[passSelect.selectedIndex];
    const qty = Math.max(1, Math.min(10, Number(qtyInput.value || 1)));
    const total = Number(opt?.dataset.price || 0) * qty;

    document.getElementById("stub-guest").textContent = nameInput.value.trim() || "Guest Name";
    document.getElementById("stub-total").textContent = fmt(total);
    document.getElementById("stub-pass-line").textContent = `${opt?.value || ""} × ${qty}`;

    const note = encodeURIComponent(`${ev.name} - ${opt?.value} x${qty}`);
    const upiBtn = document.getElementById("book-upi-link");
    upiBtn.href = `upi://pay?pa=${encodeURIComponent(cfg.upiId)}&pn=${encodeURIComponent(cfg.upiName)}&am=${total}&cu=INR&tn=${note}`;
    upiBtn.textContent = `Pay ${fmt(total)} via UPI App`;
    return { eventName: ev.name, passType: opt?.value || "", quantity: qty, amount: total };
  }

  evSelect.addEventListener("change", () => populatePassesForEvent(""));
  passSelect.addEventListener("change", updateStub);
  qtyInput.addEventListener("input", updateStub);
  nameInput.addEventListener("input", updateStub);
  document.getElementById("qty-minus").addEventListener("click", () => {
    qtyInput.value = Math.max(1, Number(qtyInput.value || 1) - 1);
    updateStub();
  });
  document.getElementById("qty-plus").addEventListener("click", () => {
    qtyInput.value = Math.min(10, Number(qtyInput.value || 1) + 1);
    updateStub();
  });

  populatePassesForEvent(initialPassKey);

  // Copy UPI ID
  document.getElementById("copy-upi-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(cfg.upiId);
      window.ROVA_APP.showToast("UPI ID copied!");
    } catch (e) {
      window.ROVA_APP.showToast("Copy UPI ID manually.");
    }
  });

  // Screenshot preview & 2 MB check
  const fileInput = document.getElementById("book-screenshot");
  const prevImg = document.getElementById("book-shot-preview");
  fileInput.addEventListener("change", () => {
    const f = fileInput.files[0];
    if (!f) { prevImg.classList.add("hidden"); return; }
    if (f.size > 2 * 1024 * 1024) {
      window.ROVA_APP.showToast("Screenshot must be 2 MB or smaller.");
      fileInput.value = "";
      prevImg.classList.add("hidden");
      return;
    }
    const r = new FileReader();
    r.onload = () => { prevImg.src = r.result; prevImg.classList.remove("hidden"); };
    r.readAsDataURL(f);
  });

  // Submit booking to Apps Script
  const submitBtn = document.getElementById("book-submit-btn");
  const resBox = document.getElementById("book-result-banner");

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!cfg.bookingOpen) return;

    const fullName = nameInput.value.trim();
    const phone = document.getElementById("book-phone").value.trim();
    const email = document.getElementById("book-email").value.trim();
    const utr = document.getElementById("book-utr").value.trim();
    const file = fileInput.files[0];

    if (!/^\d{10}$/.test(phone.replace(/[^\d]/g, "").slice(-10))) {
      window.ROVA_APP.showToast("Enter a valid 10-digit WhatsApp/Phone number.");
      return;
    }
    if (!/^\d{12}$/.test(utr)) {
      window.ROVA_APP.showToast("UTR / Transaction ID must be exactly 12 numeric digits.");
      return;
    }
    if (!file || file.size > 2 * 1024 * 1024) {
      window.ROVA_APP.showToast("Upload a valid payment screenshot (max 2 MB).");
      return;
    }

    const { eventName, passType, quantity, amount } = updateStub();
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting Booking...";
    resBox.classList.add("hidden");

    try {
      const base64Data = await readFileBase64(file);
      const res = await fetch(window.ROVA_APP.scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "bookTicket",
          eventName,
          name: fullName,
          phone,
          email,
          passType,
          quantity,
          amount,
          utr,
          screenshotBase64: base64Data,
          screenshotMimeType: file.type || "image/jpeg",
          screenshotFileName: file.name || `UTR_${utr}.jpg`
        })
      });
      const data = await res.json();
      if (data.status === "success") {
        resBox.className = "banner-msg banner-ok";
        resBox.innerHTML = `
          <strong>Booking Confirmed!</strong><br>
          Reference ID: <strong>${escapeHtml(data.bookingId || "Confirmed")}</strong><br>
          ${escapeHtml(eventName)} • ${escapeHtml(passType)} × ${quantity} (${fmt(amount)})<br>
          Confirmation email sent to <strong>${escapeHtml(email)}</strong>.
        `;
        resBox.classList.remove("hidden");
        bookingForm.reset();
        prevImg.classList.add("hidden");
        populatePassesForEvent("");
        window.ROVA_APP.showToast("Booking submitted successfully!");
      } else {
        throw new Error(data.message || "Could not submit booking.");
      }
    } catch (err) {
      resBox.className = "banner-msg banner-err";
      resBox.textContent = err.message || "Network error. Please try again.";
      resBox.classList.remove("hidden");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Confirm & Submit Booking";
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

function escapeHtml(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
