/* ==========================================================================
   Rova Events — Home Page Renderer (index.html)
   ========================================================================== */
(async function initHomePage() {
  const cfg = await window.ROVA_APP.loadLiveConfig();
  const feat = window.ROVA_APP.getFeaturedEvent(cfg);
  const fmt = window.ROVA_APP.formatINR;
  const waDigits = window.ROVA_APP.cleanWhatsAppDigits(cfg.whatsapp);

  // Announcement
  const ann = document.getElementById("announcement-bar");
  if (ann) {
    if (cfg.announcementBanner && cfg.announcementBanner.trim()) {
      ann.textContent = cfg.announcementBanner.trim();
      ann.classList.remove("hidden");
    } else {
      ann.classList.add("hidden");
    }
  }

  // Logo & Hero
  const logoEl = document.getElementById("site-logo");
  if (logoEl && cfg.logoUrl) logoEl.src = cfg.logoUrl;

  const statusPill = document.getElementById("home-status-pill");
  const statusText = document.getElementById("home-status-text");
  if (statusPill && statusText) {
    statusPill.classList.toggle("closed", !cfg.bookingOpen);
    statusText.textContent = cfg.bookingOpen ? "Passes Live Now" : "Bookings Closed";
  }

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined && val !== null) el.textContent = val;
  };

  setText("home-hero-headline", cfg.heroHeadline);
  setText("home-hero-subtitle", cfg.heroSubtitle);
  const heroImg = document.getElementById("home-hero-img");
  if (heroImg && cfg.heroBgUrl) heroImg.src = cfg.heroBgUrl;

  // Featured Event Spotlight & Passes
  if (feat) {
    const posterImg = document.getElementById("home-poster-img");
    if (posterImg && feat.posterUrl) posterImg.src = feat.posterUrl;

    setText("home-event-cat", feat.category);
    setText("spotlight-cat-chip", feat.category);
    setText("home-event-name", feat.name);
    setText("spotlight-title", feat.name);
    setText("home-event-date", feat.dateLabel);
    setText("spotlight-date", feat.dateLabel);
    setText("spotlight-desc", feat.description);
    setText("passes-section-heading", `Passes — ${feat.name}`);

    const featParam = encodeURIComponent(feat.id);
    document.querySelectorAll("[data-pick-pass]").forEach((a) => {
      const pKey = a.dataset.pickPass;
      a.href = `book.html?event=${featParam}&pass=${encodeURIComponent(pKey)}`;
      const lbl = document.getElementById("price-lbl-" + pKey);
      if (lbl && feat.prices[pKey] !== undefined) lbl.textContent = fmt(feat.prices[pKey]);
    });

    const reserveBtn = document.getElementById("hero-reserve-btn");
    const spotBtn = document.getElementById("spotlight-book-btn");
    if (reserveBtn) reserveBtn.href = `book.html?event=${featParam}`;
    if (spotBtn) spotBtn.href = `book.html?event=${featParam}`;

    startCountdown(feat.countdownTarget);
  }

  // Multi-Event Upcoming Catalog Grid
  const evGrid = document.getElementById("home-events-grid");
  if (evGrid) {
    evGrid.innerHTML = "";
    (cfg.events || []).forEach((ev) => {
      const allP = Object.values(ev.prices || {}).map(Number).filter((x) => x > 0);
      const minPrice = allP.length ? fmt(Math.min(...allP)) : "—";
      const isFeat = feat && ev.id === feat.id;

      const card = document.createElement("article");
      card.className = "event-mini-card";
      card.innerHTML = `
        <div class="event-mini-thumb">
          <span class="poster-chip"></span>
          <img alt="" />
        </div>
        <div class="event-mini-body">
          <h3></h3>
          <p style="font-size:0.84rem;color:var(--secondary);font-weight:600;"></p>
          <p style="font-size:0.88rem;color:var(--secondary-soft);"></p>
          <div class="event-mini-footer">
            <div>
              <span style="display:block;font-size:0.7rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--secondary);">Starting From</span>
              <strong style="font-family:var(--font-mono);font-size:1.1rem;color:var(--primary);">${minPrice}</strong>
            </div>
            <a class="btn btn-primary btn-sm">Book Event →</a>
          </div>
        </div>
      `;
      card.querySelector(".poster-chip").textContent = (isFeat ? "Featured • " : "") + (ev.category || "Event");
      const img = card.querySelector("img");
      img.src = ev.posterUrl || "assets/poster.jpg";
      img.alt = ev.name;
      card.querySelector("h3").textContent = ev.name;
      card.querySelectorAll("p")[0].textContent = ev.dateLabel;
      card.querySelectorAll("p")[1].textContent = ev.description || "Curated Rova Events experience with instant UPI passes.";
      card.querySelector("a").href = `book.html?event=${encodeURIComponent(ev.id)}`;
      evGrid.appendChild(card);
    });
  }

  // Sponsors
  ["bronze", "silver", "gold"].forEach((tier) => {
    const sp = cfg.sponsors[tier];
    if (!sp) return;
    setText(`home-sp-${tier}-head`, sp.heading);
    const ul = document.getElementById(`home-sp-${tier}-list`);
    if (ul) {
      ul.innerHTML = "";
      (sp.benefits || []).forEach((b) => {
        if (!String(b).trim()) return;
        const li = document.createElement("li");
        li.textContent = b;
        ul.appendChild(li);
      });
    }
    const cta = document.getElementById(`home-sp-${tier}-cta`);
    if (cta && waDigits) {
      cta.href = `https://wa.me/${waDigits}?text=${encodeURIComponent("Hi Rova Events, we are interested in " + sp.heading + " sponsorship.")}`;
    }
  });

  // FAQs
  const faqList = document.getElementById("home-faq-list");
  if (faqList) {
    faqList.innerHTML = "";
    (cfg.faqs || []).forEach((item, i) => {
      const div = document.createElement("div");
      div.className = "faq-item" + (i === 0 ? " open" : "");
      div.innerHTML = `
        <button type="button" class="faq-q"><span></span><span class="faq-plus">+</span></button>
        <div class="faq-a"><div class="faq-a-inner"></div></div>
      `;
      div.querySelector(".faq-q span").textContent = item.q || "";
      div.querySelector(".faq-a-inner").textContent = item.a || "";
      const ans = div.querySelector(".faq-a");
      if (i === 0) ans.style.maxHeight = "280px";
      div.querySelector(".faq-q").addEventListener("click", () => {
        const open = div.classList.toggle("open");
        ans.style.maxHeight = open ? ans.scrollHeight + "px" : "0px";
      });
      faqList.appendChild(div);
    });
  }

  // Footer & Concierge links
  const faqWa = document.getElementById("home-faq-wa");
  if (faqWa && waDigits) faqWa.href = `https://wa.me/${waDigits}`;

  const ftWa = document.getElementById("ft-wa");
  if (ftWa) { ftWa.href = `https://wa.me/${waDigits}`; ftWa.textContent = `WhatsApp: ${cfg.whatsapp}`; }
  const ftEm = document.getElementById("ft-email");
  if (ftEm) { ftEm.href = `mailto:${cfg.email}`; ftEm.textContent = cfg.email; }
  const ftIg = document.getElementById("ft-ig");
  if (ftIg) { ftIg.href = cfg.instagramUrl || "#"; ftIg.textContent = cfg.instagramHandle; }
})();

function startCountdown(iso) {
  const dEl = document.getElementById("cd-days");
  const hEl = document.getElementById("cd-hours");
  const mEl = document.getElementById("cd-mins");
  const sEl = document.getElementById("cd-secs");
  if (!dEl) return;

  const target = new Date(iso).getTime();
  function tick() {
    const diff = target - Date.now();
    if (isNaN(target) || diff <= 0) {
      dEl.textContent = hEl.textContent = mEl.textContent = sEl.textContent = "00";
      return;
    }
    dEl.textContent = String(Math.floor(diff / 86400000)).padStart(2, "0");
    hEl.textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, "0");
    mEl.textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, "0");
    sEl.textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, "0");
  }
  tick();
  setInterval(tick, 1000);
}
