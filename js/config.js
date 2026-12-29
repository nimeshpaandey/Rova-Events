/* ==========================================================================
   Rova Events — Central Configuration & Live Google Sheets CMS Loader
   ========================================================================== */
window.ROVA_APP = {
  // Connected to your deployed Google Apps Script Web App
  scriptUrl: "https://script.google.com/macros/s/AKfycbx6bPQWIv9MXzSCmy8XI7u70k7mmrbbOawvpcoKYlyOAYxrS1ITsm3NL_l6-V53xXbb/exec",

  defaultConfig: {
    bookingOpen: true,
    announcementBanner: "New Year Celebration 2027 • Passes Now Live — Sahara Estates, Gorakhpur",
    logoUrl: "assets/logo.jpg",
    heroHeadline: "An Evening of Timeless Celebration",
    heroSubtitle: "Gorakhpur's most refined New Year Eve DJ Night at Sahara Estates featuring DJ Aayu & Anchor Anisha — curated sound, gourmet dining, and effortless digital entry.",
    heroBgUrl: "assets/hero.jpg",
    featuredEventId: "evt_nye_2027",
    events: [
      {
        id: "evt_nye_2027",
        name: "New Year Celebration 2027 — DJ Night",
        category: "Flagship NYE Edition",
        dateLabel: "31 Dec 2026 • 8:00 PM Onwards • Sahara Estates, Gorakhpur",
        countdownTarget: "2026-12-31T20:00:00+05:30",
        posterUrl: "assets/poster.jpg",
        description: "Designed for guests who expect refined hospitality alongside high-energy music. Step into Sahara Estates for an open-air evening featuring DJ Aayu, Anchor Anisha, gourmet dining, and seamless digital pass entry.",
        prices: {
          entry_single: 399,
          entry_couple: 699,
          entry_group4: 1199,
          dinner_single: 1499,
          dinner_couple: 2799,
          dinner_group4: 4499
        }
      }
    ],
    sponsors: {
      bronze: {
        heading: "Bronze Partner",
        benefits: [
          "Brand logo on digital event posters & Instagram story shoutouts",
          "2 complimentary Entry Only passes",
          "On-stage mention by Anchor Anisha during the celebration"
        ]
      },
      silver: {
        heading: "Silver Partner",
        benefits: [
          "Prominent logo placement on stage backdrop & venue standees",
          "Dedicated brand activation desk inside the estate lawn",
          "4 complimentary Snacks + Unlimited Dinner passes",
          "Instagram Reels collaboration with @rova_.events"
        ]
      },
      gold: {
        heading: "Gold Title Partner",
        benefits: [
          "Co-Powered By / Title branding across passes, stage LEDs & media",
          "Exclusive VIP lounge branding & product showcase zone",
          "8 complimentary VIP Snacks + Unlimited Dinner passes",
          "Complete pre-event & aftermovie reel campaign spotlight"
        ]
      }
    },
    faqs: [
      {
        q: "What is included in Snacks + Unlimited Dinner vs Entry Only passes?",
        a: "Entry Only passes include full access to the DJ Night & celebration lawn. Snacks + Unlimited Dinner passes add curated starter snacks and an unlimited buffet dinner."
      },
      {
        q: "How will I receive my pass after UPI payment?",
        a: "Once you submit your 12-digit UTR number and payment screenshot, our verification desk confirms the transaction and emails your digital entry pass."
      },
      {
        q: "Is a government photo ID mandatory at entry?",
        a: "Yes. Every attendee must carry a valid government-issued photo ID alongside their Rova Events pass."
      },
      {
        q: "Are tickets refundable or transferable?",
        a: "All confirmed passes are non-refundable and non-transferable. Outside food, beverages, and prohibited items are not permitted."
      }
    ],
    upiId: "YOUR_UPI_ID@upi",
    upiName: "Rova Events",
    qrUrl: "assets/qr.jpg",
    whatsapp: "+916393807480",
    email: "rovaevents7@gmail.com",
    instagramHandle: "@rova_.events",
    instagramUrl: "https://instagram.com/rova_.events"
  },

  mergeConfig(raw) {
    const def = this.defaultConfig;
    const merged = Object.assign({}, def, raw || {});

    // Backwards-compatibility: upgrade legacy single-event Config into events[]
    if (!Array.isArray(merged.events) || merged.events.length === 0) {
      if (raw && raw.eventName) {
        merged.events = [{
          id: "evt_primary",
          name: raw.eventName,
          category: raw.eventCategory || def.events[0].category,
          dateLabel: raw.eventDateLabel || def.events[0].dateLabel,
          countdownTarget: raw.countdownTarget || def.events[0].countdownTarget,
          posterUrl: raw.eventPosterUrl || def.events[0].posterUrl,
          description: raw.eventDescription || def.events[0].description,
          prices: Object.assign({}, def.events[0].prices, raw.prices || {})
        }];
        merged.featuredEventId = "evt_primary";
      } else {
        merged.events = JSON.parse(JSON.stringify(def.events));
        merged.featuredEventId = def.featuredEventId;
      }
    } else {
      merged.events = merged.events.map((ev, idx) => ({
        id: ev.id || ("evt_" + idx),
        name: ev.name || "Upcoming Event",
        category: ev.category || "Event",
        dateLabel: ev.dateLabel || "",
        countdownTarget: ev.countdownTarget || def.events[0].countdownTarget,
        posterUrl: ev.posterUrl || "assets/poster.jpg",
        description: ev.description || "",
        prices: Object.assign({}, def.events[0].prices, ev.prices || {})
      }));
      if (!merged.events.some((e) => e.id === merged.featuredEventId)) {
        merged.featuredEventId = merged.events[0].id;
      }
    }

    merged.sponsors = {
      bronze: Object.assign({}, def.sponsors.bronze, raw?.sponsors?.bronze || {}),
      silver: Object.assign({}, def.sponsors.silver, raw?.sponsors?.silver || {}),
      gold: Object.assign({}, def.sponsors.gold, raw?.sponsors?.gold || {})
    };

    if (!Array.isArray(merged.faqs)) merged.faqs = def.faqs;
    return merged;
  },

  getFeaturedEvent(cfg) {
    return (cfg.events || []).find((e) => e.id === cfg.featuredEventId) || cfg.events[0];
  },

  async loadLiveConfig() {
    try {
      const res = await fetch(`${this.scriptUrl}?action=getConfig&t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });
      if (!res.ok) throw new Error("Failed to fetch live config");
      const data = await res.json();
      if (data && data.status === "success" && data.config) {
        try { localStorage.setItem("rova_cached_live_config", JSON.stringify(data.config)); } catch (e) {}
        return this.mergeConfig(data.config);
      }
    } catch (err) {
      console.warn("Using cached/default config:", err);
      try {
        const cached = localStorage.getItem("rova_cached_live_config");
        if (cached) return this.mergeConfig(JSON.parse(cached));
      } catch (e) {}
    }
    return this.mergeConfig({});
  },

  formatINR(num) {
    return "₹" + Number(num || 0).toLocaleString("en-IN");
  },

  cleanWhatsAppDigits(num) {
    return String(num || "").replace(/[^\d]/g, "");
  },

  showToast(msg, duration = 3400) {
    let el = document.getElementById("rova-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "rova-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), duration);
  }
};
