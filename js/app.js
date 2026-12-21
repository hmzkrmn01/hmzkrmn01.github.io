(function () {
  "use strict";

  const STORAGE_KEY = "namazvakti_state_v1";
  const THEME_KEY = "namazvakti_theme_v1";
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // ---------- Tema ----------
  function loadTheme() {
    try {
      const t = localStorage.getItem(THEME_KEY);
      return t === "light" || t === "dark" || t === "auto" ? t : "auto";
    } catch (e) { return "auto"; }
  }
  function effectiveTheme(t) {
    if (t === "dark" || t === "light") return t;
    try { return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch (e) { return "light"; }
  }
  function applyTheme(t) {
    const theme = t === "light" || t === "dark" ? t : "auto";
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.getElementById("themeColor");
    if (meta) meta.setAttribute("content", effectiveTheme(theme) === "dark" ? "#0e1512" : "#0f5132");
  }
  function saveTheme(t) {
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
  }
  applyTheme(loadTheme());
  try {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { applyTheme(loadTheme()); });
  } catch (e) {}

  const PRAYER_META = {
    fajr: { name: "İmsak", note: "Sabah namazı vakti başlar", icon: "imsak" },
    sunrise: { name: "Güneş", note: "İmsak sona erer, güneş doğar", icon: "sunrise" },
    dhuhr: { name: "Öğle", note: "Öğle namazı vakti", icon: "sun" },
    asr: { name: "İkindi", note: "İkindi namazı vakti", icon: "sunlow" },
    maghrib: { name: "Akşam", note: "Akşam namazı vakti", icon: "sunset" },
    isha: { name: "Yatsı", note: "Yatsı namazı vakti", icon: "moon" }
  };
  const ORDER = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
  const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const DAYS_SHORT = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

  // ---------- Durum ----------
  function defaultCity() {
    const list = window.CITIES || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].name === "İstanbul") return { name: list[i].name, lat: list[i].lat, lng: list[i].lng };
    }
    return { name: "İstanbul", lat: 41.0082, lng: 28.9784 };
  }

  function loadState() {
    const base = { city: defaultCity(), method: "turkey", guideCat: "rakat", verseOffset: 0, cal: { open: false, y: null, m: null } };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.city && typeof s.city.lat === "number" && typeof s.city.lng === "number" && typeof s.city.name === "string" &&
            isFinite(s.city.lat) && isFinite(s.city.lng) &&
            s.city.lat >= -90 && s.city.lat <= 90 && s.city.lng >= -180 && s.city.lng <= 180 &&
            (s.city.name === "Konumum" || (window.CITIES || []).some(function (c) { return c.name === s.city.name; }))) {
          base.city = { name: s.city.name, lat: s.city.lat, lng: s.city.lng };
        }
        if (s.method && window.Prayer.METHODS[s.method]) base.method = s.method;
        if (s.guideCat && window.GUIDE.categories.some(function (c) { return c.id === s.guideCat; })) base.guideCat = s.guideCat;
      }
    } catch (e) {}
    return base;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ city: state.city, method: state.method, guideCat: state.guideCat }));
    } catch (e) {}
  }

  const state = loadState();
  let toastTimer = null;

  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 3200);
  }

  // ---------- İkonlar ----------
  function prayerIcon(kind) {
    const open = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    const end = "</svg>";
    if (kind === "imsak") {
      return open + '<path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z"/><path d="M16.5 5.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="currentColor" stroke="none"/>' + end;
    }
    if (kind === "sunrise") {
      return open + '<path d="M12 2.5v3M4.9 6.4l2.1 2.1M19.1 6.4L17 8.5"/><path d="M7.5 15a4.5 4.5 0 0 1 9 0"/><path d="M2.5 19h19M6 21.5h12"/>' + end;
    }
    if (kind === "sun") {
      return open + '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>' + end;
    }
    if (kind === "sunlow") {
      return open + '<circle cx="12" cy="14" r="4"/><path d="M12 4.5v2.5M4.9 8.4l1.8 1.8M19.1 8.4l-1.8 1.8M2.5 21h19"/>' + end;
    }
    if (kind === "sunset") {
      return open + '<path d="M12 4v1.5M4.9 8.4l2.1 2.1M19.1 8.4L17 10.5"/><path d="M7.5 17a4.5 4.5 0 0 1 9 0"/><path d="M2.5 21h19"/><path d="M9 4.2L12 6l3-1.8" fill="none"/>' + end;
    }
    if (kind === "moon") {
      return open + '<path d="M19.5 13.5A8 8 0 1 1 10.5 4.5a6.5 6.5 0 0 0 9 9z"/><path d="M17.5 5.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="currentColor" stroke="none"/>' + end;
    }
    return open + '<circle cx="12" cy="12" r="8"/>' + end;
  }

  // ---------- Reklamlar ----------
  // Reklamlar yalnızca görünen sayfada ve sayfa sonlarında yüklenir.
  function mountAds() {
    const active = document.querySelector(".view.active");
    if (!active) return;
    const cfg = (window.APP_CONFIG && window.APP_CONFIG.adsense) || { client: "", slots: {} };
    const slots = cfg.slots || {};
    $$(".ad-slot", active).forEach(function (el) {
      if (el.dataset.mounted) return;
      el.dataset.mounted = "1";
      const key = el.dataset.slot;
      const slotId = String(slots[key] || "").replace(/[^0-9]/g, "");
      const client = /^ca-pub-[0-9]{16}$/.test(String(cfg.client || "")) ? String(cfg.client) : "";
      if (client && slotId) {
        if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
          s.crossOrigin = "anonymous";
          document.head.appendChild(s);
        }
        el.innerHTML =
          '<ins class="adsbygoogle" style="display:block" data-ad-client="' + client + '" data-ad-slot="' + slotId + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
      } else {
        el.innerHTML =
          '<div class="ad-placeholder"><span class="ad-tag">Reklam</span><span class="ad-note">Reklam alanı · AdSense kimliği eklenince burada görünür</span></div>';
      }
    });
  }

  // ---------- Vakitler ----------
  function renderTimes() {
    const st = window.Prayer.getStatus(state.city.lat, state.city.lng, state.method);
    const p = st.parts;

    const dateObj = new Date(Date.UTC(p.y, p.m - 1, p.d));
    let dateStr = "";
    try {
      dateStr = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(dateObj);
    } catch (e) {
      dateStr = p.d + " " + MONTHS[p.m - 1] + " " + p.y + ", " + DAYS_SHORT[p.weekday];
    }

    $("#heroDate").textContent = dateStr;
    $("#heroCity").textContent = state.city.name;
    $("#locName").textContent = state.city.name;
    $("#setCityName").textContent = state.city.name;

    const methodLabel = window.Prayer.METHODS[state.method].label;
    $("#methodHint").textContent = state.method === "turkey" ? "Diyanet yöntemi · Türkiye saati" : methodLabel + " · Türkiye saati";
    $("#heroNote").textContent = state.method === "turkey" ? "Diyanet yöntemi" : "Özel yöntem";

    updateHero(st);

    const nowMin = p.minutes + p.seconds / 60;
    let rows = "";
    ORDER.forEach(function (key) {
      const meta = PRAYER_META[key];
      const mins = st.today[key];
      const isPrayer = key !== "sunrise";
      const isNext = key === st.nextKey && st.nextAbs < 1440;
      const isCurrent = isPrayer && key === st.prevKey;
      let badgeHtml = "";
      let cls = "prayer-row";
      if (isNext) {
        badgeHtml = '<span class="badge next">Sıradaki</span>';
        cls += " next";
      } else if (isCurrent) {
        badgeHtml = '<span class="badge now">Şu an</span>';
      } else if (mins <= nowMin) {
        cls += " passed";
        if (isPrayer) badgeHtml = '<span class="badge">Geçti</span>';
      }
      rows +=
        '<div class="' + cls + '">' +
          '<span class="prayer-icon">' + prayerIcon(meta.icon) + "</span>" +
          '<div class="prayer-info"><div class="prayer-name">' + meta.name + '</div><div class="prayer-note">' + meta.note + "</div></div>" +
          '<div class="prayer-side">' + badgeHtml + '<span class="prayer-time">' + window.Prayer.formatMinutes(mins) + "</span></div>" +
        "</div>";
    });
    $("#prayerList").innerHTML = rows;

    renderVerseMini();
  }

  function updateHero(st) {
    const meta = PRAYER_META[st.nextKey];
    const isTomorrow = st.nextAbs >= 1440;
    $("#heroNextLabel").textContent = isTomorrow ? "Sıradaki vakit · Yarın" : "Sıradaki vakit";
    $("#nextName").textContent = meta.name;
    $("#nextTime").textContent = window.Prayer.formatMinutes(st.nextAbs);
    $("#countdown").textContent = window.Prayer.formatCountdown(st.remainingSeconds);
    $("#progressFill").style.width = (st.progress * 100).toFixed(1) + "%";
    const prevMeta = PRAYER_META[st.prevKey];
    $("#prevLabel").textContent = "Önceki: " + prevMeta.name + " " + window.Prayer.formatMinutes(st.prevAbs);
  }

  // ---------- Takvim ----------
  function renderCalendar() {
    const wrap = $("#calWrap");
    const nav = $("#calNav");
    const btn = $("#calToggle");
    const hint = $("#calHint");
    if (!state.cal.open) {
      wrap.classList.add("hidden");
      nav.classList.add("hidden");
      if (hint) hint.classList.add("hidden");
      btn.textContent = "Tabloyu Göster";
      return;
    }
    wrap.classList.remove("hidden");
    nav.classList.remove("hidden");
    if (hint) hint.classList.remove("hidden");
    btn.textContent = "Tabloyu Gizle";

    const today = window.Prayer.turkeyParts(new Date());
    if (state.cal.y === null) { state.cal.y = today.y; state.cal.m = today.m; }
    const y = state.cal.y;
    const m = state.cal.m;
    $("#calMonthLabel").textContent = MONTHS[m - 1] + " " + y;

    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let html = '<table class="cal-table"><thead><tr><th>Gün</th><th>İmsak</th><th>Güneş</th><th>Öğle</th><th>İkindi</th><th>Akşam</th><th>Yatsı</th></tr></thead><tbody>';
    for (let d = 1; d <= days; d++) {
      const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const t = window.Prayer.timesForDay(state.city.lat, state.city.lng, y, m, d, state.method);
      const isToday = y === today.y && m === today.m && d === today.d;
      html +=
        '<tr' + (isToday ? ' class="today"' : "") + ">" +
          "<td>" + d + " " + DAYS_SHORT[wd] + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.fajr) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.sunrise) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.dhuhr) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.asr) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.maghrib) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.isha) + "</td>" +
        "</tr>";
    }
    html += "</tbody></table>";
    wrap.innerHTML = html;
  }

  // ---------- Ayetler ----------
  function todayVerseIndex() {
    return window.Notify.verseIndexForDate(new Date());
  }

  function renderVerseMini() {
    const list = window.VERSES || [];
    if (!list.length) return;
    const v = list[todayVerseIndex()];
    const el = $("#verseMini");
    el.innerHTML =
      '<div class="verse-mini-body">' +
        '<div class="verse-mini-label">Günün Ayeti</div>' +
        '<div class="verse-mini-meal">' + v.meal + "</div>" +
        '<div class="verse-mini-ref">' + v.ref + "</div>" +
      "</div>" +
      '<span class="verse-mini-arrow">Oku →</span>';
    el.onclick = function () {
      state.verseOffset = 0;
      switchView("verse");
    };
  }

  function renderVerse() {
    const list = window.VERSES || [];
    if (!list.length) return;
    const n = list.length;
    const idx = ((todayVerseIndex() + state.verseOffset) % n + n) % n;
    const v = list[idx];
    $("#verseBadge").textContent = state.verseOffset === 0 ? "Bugünün Ayeti" : "Ayet";
    $("#verseRef").textContent = v.ref;
    $("#verseArabic").textContent = v.arabic;
    $("#verseMeal").textContent = v.meal;
    $("#verseToday").disabled = state.verseOffset === 0;
    $("#versePrev").onclick = function () { state.verseOffset -= 1; renderVerse(); };
    $("#verseNext").onclick = function () { state.verseOffset += 1; renderVerse(); };
    $("#verseToday").onclick = function () { state.verseOffset = 0; renderVerse(); };
    $("#verseShare").onclick = function () { shareVerse(v); };
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  }

  function shareVerse(v) {
    const text = v.meal + "\n(" + v.ref + ")\n— Namaz Vakti";
    if (navigator.share) {
      navigator.share({ title: "Günün Ayeti", text: text }).catch(function () {});
      return;
    }
    copyText(text).then(function () {
      toast("Ayet panoya kopyalandı.");
    }).catch(function () {
      toast("Ayet kopyalanamadı.");
    });
  }

  // ---------- Bildirim panelleri ----------
  function permText(perm) {
    if (perm === "granted") return { text: "Bildirim izni verildi.", cls: "ok" };
    if (perm === "denied") return { text: "Bildirim izni reddedildi. Tarayıcı ayarlarından izin verin.", cls: "warn" };
    if (perm === "unsupported") return { text: "Bu tarayıcı bildirimleri desteklemiyor.", cls: "warn" };
    return { text: "Bildirim izni henüz verilmedi.", cls: "warn" };
  }

  function renderNotifyPanels() {
    const s = window.Notify.load();
    const pt = permText(window.Notify.permission());
    $$("[data-notify-panel]").forEach(function (panel) {
      panel.innerHTML =
        "<h2>Günlük Ayet Bildirimi</h2>" +
        '<label class="switch-row">' +
          "<div>" +
            '<div class="row-title">Her gün ayet bildirimi</div>' +
            '<div class="row-sub">Günün ayeti seçtiğiniz saatte bildirim olarak gelir.</div>' +
            '<div class="perm-state ' + pt.cls + '" data-role="perm">' + pt.text + "</div>" +
          "</div>" +
          '<input type="checkbox" class="switch" data-role="toggle"' + (s.enabled ? " checked" : "") + ' aria-label="Günlük ayet bildirimi">' +
        "</label>" +
        '<div class="time-row">' +
          "<label for=\"notifyTime\">Bildirim saati</label>" +
          '<input type="time" data-role="time" value="' + s.time + '" aria-label="Bildirim saati">' +
        "</div>" +
        '<div class="notify-actions">' +
          '<button type="button" class="btn" data-role="test">Test bildirimi gönder</button>' +
        "</div>" +
        '<p class="note">Bildirimler tarayıcı izni ile çalışır ve ücretsizdir. Uygulamayı telefonun ana ekranına eklerseniz arka planda daha düzenli çalışır. Bazı tarayıcılar arka planda bildirimi kısıtlayabilir.</p>';

      const toggle = $('[data-role="toggle"]', panel);
      const time = $('[data-role="time"]', panel);
      const test = $('[data-role="test"]', panel);

      toggle.addEventListener("change", async function () {
        const cur = window.Notify.load();
        if (toggle.checked) {
          const perm = await window.Notify.requestPermission();
          if (perm !== "granted") {
            cur.enabled = false;
            window.Notify.save(cur);
            toast("Bildirim izni verilmedi.");
            renderNotifyPanels();
            return;
          }
          cur.enabled = true;
          cur.time = time.value || "09:00";
          window.Notify.save(cur);
          window.Notify.registerPeriodicSync();
          toast("Günlük ayet bildirimi açıldı.");
        } else {
          cur.enabled = false;
          window.Notify.save(cur);
          toast("Günlük ayet bildirimi kapatıldı.");
        }
        renderNotifyPanels();
      });

      time.addEventListener("change", function () {
        const cur = window.Notify.load();
        cur.time = time.value || "09:00";
        window.Notify.save(cur);
        toast("Bildirim saati " + cur.time + " olarak ayarlandı.");
      });

      test.addEventListener("click", async function () {
        if (!window.Notify.supported()) {
          toast("Bu tarayıcı bildirimleri desteklemiyor.");
          return;
        }
        let perm = window.Notify.permission();
        if (perm === "default") perm = await window.Notify.requestPermission();
        if (perm !== "granted") {
          toast("Bildirim için izin gerekli.");
          renderNotifyPanels();
          return;
        }
        const list = window.VERSES || [];
        const v = list[todayVerseIndex()];
        if (!v) return;
        const ok = await window.Notify.show(v, true);
        const cur = window.Notify.load();
        if (cur.enabled) {
          cur.lastDate = window.Notify.todayKey();
          window.Notify.save(cur);
        }
        toast(ok ? "Test bildirimi gönderildi." : "Bildirim gönderilemedi.");
      });
    });
  }

  // ---------- Namaz vakti bildirimleri paneli ----------
  function renderPrayerPanel() {
    const panel = $("[data-prayer-panel]");
    if (!panel) return;
    const s = window.Notify.loadPrayer();
    const pt = permText(window.Notify.permission());
    panel.innerHTML =
      "<h2>Namaz Vakti Bildirimleri</h2>" +
      '<label class="switch-row">' +
        "<div>" +
          '<div class="row-title">Namaz vakti bildirimleri</div>' +
          '<div class="row-sub">Beş vakit için bildirim ve ezan sesi.</div>' +
          '<div class="perm-state ' + pt.cls + '" data-role="perm">' + pt.text + "</div>" +
        "</div>" +
        '<input type="checkbox" class="switch" data-role="p-toggle"' + (s.enabled ? " checked" : "") + ' aria-label="Namaz vakti bildirimleri">' +
      "</label>" +
      '<label class="switch-row">' +
        "<div>" +
          '<div class="row-title">15 dakika önce hatırlat</div>' +
          '<div class="row-sub">Vakit girmeden 15 dakika önce bildirim gelir.</div>' +
        "</div>" +
        '<input type="checkbox" class="switch" data-role="p-pre"' + (s.pre15 ? " checked" : "") + ' aria-label="15 dakika önce hatırlat">' +
      "</label>" +
      '<label class="switch-row">' +
        "<div>" +
          '<div class="row-title">Vakit girince ezan sesi çal</div>' +
          '<div class="row-sub">Vakit girdiğinde ezan sesi çalar.</div>' +
        "</div>" +
        '<input type="checkbox" class="switch" data-role="p-sound"' + (s.sound ? " checked" : "") + ' aria-label="Ezan sesi çal">' +
      "</label>" +
      '<div class="notify-actions">' +
        '<button type="button" class="btn" data-role="p-test-sound">Sesi dinle</button>' +
      "</div>" +
      '<p class="note">Ses ve bildirimler uygulama açıkken çalışır; arka planda tarayıcı sınırlaması olabilir.</p>';

    const toggle = $('[data-role="p-toggle"]', panel);
    const pre = $('[data-role="p-pre"]', panel);
    const sound = $('[data-role="p-sound"]', panel);
    const testBtn = $('[data-role="p-test-sound"]', panel);

    toggle.addEventListener("change", async function () {
      const cur = window.Notify.loadPrayer();
      if (toggle.checked) {
        let perm = window.Notify.permission();
        if (perm === "default") perm = await window.Notify.requestPermission();
        if (window.Notify.permission() !== "granted") {
          // Bildirim izni yoksa yine de sesli hatırlatma kullanılabilir.
          toast("Bildirim izni verilmedi. Hatırlatmalar yalnızca sesle çalışır.");
        }
        window.Notify.unlockAudio();
        cur.enabled = true;
        cur.pre15 = pre.checked;
        cur.sound = sound.checked;
        cur.soundType = "ezan";
        window.Notify.savePrayer(cur);
        toast("Namaz vakti hatırlatmaları açıldı.");
      } else {
        cur.enabled = false;
        window.Notify.savePrayer(cur);
        toast("Namaz vakti hatırlatmaları kapatıldı.");
      }
      renderPrayerPanel();
    });

    pre.addEventListener("change", function () {
      const cur = window.Notify.loadPrayer();
      cur.pre15 = pre.checked;
      window.Notify.savePrayer(cur);
      toast(cur.pre15 ? "15 dakika önce hatırlatma açıldı." : "15 dakika önce hatırlatma kapatıldı.");
    });

    sound.addEventListener("change", function () {
      const cur = window.Notify.loadPrayer();
      cur.sound = sound.checked;
      window.Notify.savePrayer(cur);
    });

    testBtn.addEventListener("click", async function () {
      window.Notify.unlockAudio();
      toast("Ses çalınıyor…");
      const ok = await window.Notify.playEzan("ezan");
      if (!ok) toast("Ses çalınamadı. Tarayıcı ses iznini kontrol edin.");
    });
  }

  // ---------- Öğretici ----------
  function renderGuide() {
    const G = window.GUIDE;
    const chips = $("#guideChips");
    chips.innerHTML = G.categories.map(function (c) {
      return '<button type="button" class="chip' + (c.id === state.guideCat ? " active" : "") + '" data-cat="' + c.id + '" role="tab" aria-selected="' + (c.id === state.guideCat) + '">' + c.icon + " " + c.title + "</button>";
    }).join("");

    const cat = state.guideCat;
    let html = "";

    if (cat === "rakat") {
      const r = G.rakat;
      html +=
        '<div class="card guide-card">' +
          "<h2>Beş Vakit Namazın Rekat Sayıları</h2>" +
          '<p class="guide-intro">' + r.intro + "</p>" +
          '<p class="scroll-hint">Yana kaydırarak tüm sütunları görebilirsiniz →</p>' +
          '<div class="table-wrap"><table class="rakat-table"><thead><tr>' +
            "<th>Vakit</th><th>İlk Sünnet</th><th>Farz</th><th>Son Sünnet</th><th>Vitir</th><th>Toplam</th>" +
          "</tr></thead><tbody>" +
          r.rows.map(function (row) {
            return "<tr><td>" + row.name + "</td><td>" + row.ilkSunnet + "</td><td>" + row.farz + "</td><td>" + row.sonSunnet + '</td><td class="' + (row.vitir !== "—" ? "vitir" : "") + '">' + row.vitir + '</td><td class="total">' + row.toplam + "</td></tr>";
          }).join("") +
          "</tbody></table></div>" +
          '<ul class="note-list">' + r.notes.map(function (n) { return "<li>" + n + "</li>"; }).join("") + "</ul>" +
        "</div>";
    } else if (cat === "abdest") {
      const a = G.abdest;
      html +=
        '<div class="card guide-card">' +
          "<h2>Abdest Nasıl Alınır?</h2>" +
          '<p class="guide-intro">' + a.intro + "</p>" +
          '<div class="steps">' +
          a.steps.map(function (s, i) {
            return '<div class="step"><span class="step-num">' + (i + 1) + '</span><div><div class="step-title">' + s.title + '</div><div class="step-text">' + s.text + "</div></div></div>";
          }).join("") +
          "</div>" +
        "</div>" +
        '<div class="card guide-card"><h2>Bilmeniz Gerekenler</h2><ul class="note-list">' +
          a.notes.map(function (n) { return "<li>" + n + "</li>"; }).join("") +
        "</ul></div>";
    } else if (cat === "kilinis") {
      const k = G.kilinis;
      html +=
        '<div class="card guide-card">' +
          "<h2>Namaz Nasıl Kılınır? (Adım Adım)</h2>" +
          '<p class="guide-intro">' + k.intro + "</p>" +
          '<div class="steps">' +
          k.steps.map(function (s, i) {
            return '<div class="step"><span class="step-num">' + (i + 1) + '</span><div><div class="step-title">' + s.title + '</div><div class="step-text">' + s.text + "</div></div></div>";
          }).join("") +
          "</div>" +
        "</div>" +
        '<div class="card guide-card"><h2>Diğer Rekatlarda Farklar</h2><div class="steps">' +
          k.extra.map(function (e) {
            return '<div class="extra-box"><h3>' + e.title + "</h3><p>" + e.text + "</p></div>";
          }).join("") +
        "</div></div>";
    } else if (cat === "dualar") {
      html += '<div class="card guide-card"><h2>Namazda Okunan Dualar</h2><p class="guide-intro">Aşağıdaki duaları Arapça metniyle, okunuşuyla ve Türkçe anlamıyla bulabilirsiniz. Namazda Fatiha ve surelerin dışında kalan duaların Arapça okunması esastır.</p></div>';
      html += G.dualar.map(function (d) {
        return (
          '<div class="card dua-card">' +
            '<div class="dua-head"><div class="dua-name">' + d.name + '</div><div class="dua-when">' + d.when + "</div></div>" +
            '<div class="dua-arabic" dir="rtl" lang="ar">' + d.arabic + "</div>" +
            '<div class="dua-row"><b>Okunuşu:</b> <span class="dua-okunus">' + d.okunus + "</span></div>" +
            '<div class="dua-row"><b>Anlamı:</b> <span class="dua-anlam">' + d.anlam + "</span></div>" +
          "</div>"
        );
      }).join("");
    } else if (cat === "tesbihat") {
      const t = G.tesbihat;
      html +=
        '<div class="card guide-card">' +
          "<h2>Namazdan Sonra Tesbihat</h2>" +
          '<p class="guide-intro">' + t.intro + "</p>" +
          '<div class="steps">' +
          t.items.map(function (it, i) {
            return '<div class="step"><span class="step-num">' + (i + 1) + '</span><div><div class="step-title">' + it.title + '</div><div class="step-text">' + it.text + "</div></div></div>";
          }).join("") +
          "</div>" +
        "</div>";
    } else if (cat === "sorular") {
      html +=
        '<div class="card faq">' +
          G.sorular.map(function (f, i) {
            return "<details" + (i === 0 ? " open" : "") + "><summary>" + f.q + "</summary><p>" + f.a + "</p></details>";
          }).join("") +
        "</div>";
    }

    $("#guideContent").innerHTML = html;

    $$(".chip", chips).forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.guideCat = btn.dataset.cat;
        saveState();
        renderGuide();
      });
    });
  }

  // ---------- Ayarlar ----------
  function renderSettings() {
    $("#setCityName").textContent = state.city.name;
    const sel = $("#methodSelect");
    const methods = window.Prayer.METHODS;
    sel.innerHTML = Object.keys(methods).map(function (key) {
      return '<option value="' + key + '"' + (key === state.method ? " selected" : "") + ">" + methods[key].label + "</option>";
    }).join("");
    sel.onchange = function () {
      state.method = sel.value;
      saveState();
      renderTimes();
      renderCalendar();
      if (state.view === "imsak") renderImsak();
      toast("Hesaplama yöntemi değiştirildi.");
    };
    const themeSel = $("#themeSelect");
    if (themeSel) {
      themeSel.value = loadTheme();
      themeSel.onchange = function () {
        const t = themeSel.value === "light" || themeSel.value === "dark" ? themeSel.value : "auto";
        saveTheme(t);
        applyTheme(t);
        toast(t === "dark" ? "Koyu tema açıldı." : t === "light" ? "Açık tema açıldı." : "Tema cihaz ayarına bırakıldı.");
      };
    }
  }

  // ---------- Şehir seçimi ----------
  function renderCityList(query) {
    const q = (query || "").toLocaleLowerCase("tr").trim();
    const list = (window.CITIES || []).filter(function (c) {
      return !q || c.name.toLocaleLowerCase("tr").indexOf(q) !== -1;
    });
    const box = $("#cityList");
    if (!list.length) {
      box.innerHTML = '<div class="city-empty">Aramanızla eşleşen şehir bulunamadı.</div>';
      return;
    }
    box.innerHTML = list.map(function (c) {
      const active = c.name === state.city.name && Math.abs(c.lat - state.city.lat) < 0.001;
      return '<button type="button" class="city-item' + (active ? " active" : "") + '" data-name="' + c.name + '" data-lat="' + c.lat + '" data-lng="' + c.lng + '">' + c.name + "</button>";
    }).join("");
  }

  function openCityModal() {
    $("#cityModal").classList.remove("hidden");
    $("#citySearch").value = "";
    renderCityList("");
    setTimeout(function () { $("#citySearch").focus(); }, 50);
  }

  function closeCityModal() {
    $("#cityModal").classList.add("hidden");
  }

  function setCity(city) {
    state.city = city;
    saveState();
    renderTimes();
    renderCalendar();
    renderSettings();
    if (state.view === "imsak") renderImsak();
  }

  function bindCityModal() {
    $("#cityClose").addEventListener("click", closeCityModal);
    $("#cityModal").addEventListener("click", function (e) {
      if (e.target === $("#cityModal")) closeCityModal();
    });
    $("#citySearch").addEventListener("input", function (e) {
      renderCityList(e.target.value);
    });
    $("#cityList").addEventListener("click", function (e) {
      const btn = e.target.closest(".city-item");
      if (!btn) return;
      setCity({ name: btn.dataset.name, lat: parseFloat(btn.dataset.lat), lng: parseFloat(btn.dataset.lng) });
      closeCityModal();
      toast(btn.dataset.name + " için vakitler güncellendi.");
    });
    $("#geoBtn").addEventListener("click", function () {
      if (!navigator.geolocation) {
        toast("Bu tarayıcı konum özelliğini desteklemiyor.");
        return;
      }
      const btn = this;
      btn.disabled = true;
      btn.textContent = "Konum alınıyor…";
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          btn.disabled = false;
          btn.textContent = "Konumumu Kullan";
          setCity({ name: "Konumum", lat: pos.coords.latitude, lng: pos.coords.longitude });
          closeCityModal();
          toast("Konumunuza göre vakitler güncellendi.");
        },
        function () {
          btn.disabled = false;
          btn.textContent = "Konumumu Kullan";
          toast("Konum alınamadı. Lütfen listeden şehir seçin.");
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
      );
    });
  }

  // ---------- Ramazan / İmsak ----------
  function hijriOf(dateUTC) {
    try {
      const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
        year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC"
      }).formatToParts(dateUTC);
      const o = { y: 0, m: 0, d: 0 };
      parts.forEach(function (part) {
        if (part.type === "year") o.y = parseInt(part.value, 10);
        if (part.type === "month") o.m = parseInt(part.value, 10);
        if (part.type === "day") o.d = parseInt(part.value, 10);
      });
      return o;
    } catch (e) {
      return null;
    }
  }

  // bugün Ramazan mı? Değilse ve önizleme modundaysak (?ramazan=1) yaklaşan Ramazan'ı bulur.
  function ramadanInfo(now) {
    const t = window.Prayer.turkeyParts(now || new Date());
    const baseUTC = Date.UTC(t.y, t.m - 1, t.d);
    const today = hijriOf(new Date(baseUTC));
    if (!today) return { visible: false, inRamadan: false };
    let preview = false;
    try { preview = new URLSearchParams(window.location.search).get("ramazan") === "1"; } catch (e) {}
    const inRamadan = today.m === 9;
    if (!inRamadan && !preview) return { visible: false, inRamadan: false };

    let targetYear = inRamadan ? today.y : null;
    if (!inRamadan) {
      for (let i = 0; i <= 400; i++) {
        const h = hijriOf(new Date(baseUTC + i * 86400000));
        if (h && h.m === 9) { targetYear = h.y; break; }
      }
    }
    if (targetYear === null) return { visible: false, inRamadan: false };

    let startOff = 0;
    if (inRamadan) {
      for (let i = 1; i <= 40; i++) {
        const h = hijriOf(new Date(baseUTC - i * 86400000));
        if (h && h.m === 9 && h.y === targetYear) startOff = -i; else break;
      }
    } else {
      for (let i = 0; i <= 400; i++) {
        const h = hijriOf(new Date(baseUTC + i * 86400000));
        if (h && h.m === 9 && h.y === targetYear) { startOff = i; break; }
      }
    }
    let endOff = startOff;
    for (let i = startOff + 1; i <= startOff + 40; i++) {
      const h = hijriOf(new Date(baseUTC + i * 86400000));
      if (h && h.m === 9 && h.y === targetYear) endOff = i; else break;
    }
    return {
      visible: true,
      inRamadan: inRamadan,
      preview: !inRamadan,
      year: targetYear,
      startOff: startOff,
      endOff: endOff,
      days: endOff - startOff + 1,
      todayUTC: baseUTC
    };
  }

  function formatUTCDate(ms, withWeekday) {
    try {
      const opts = { day: "numeric", month: "long", timeZone: "UTC" };
      if (withWeekday) opts.weekday = "short";
      return new Intl.DateTimeFormat("tr-TR", opts).format(new Date(ms));
    } catch (e) {
      const d = new Date(ms);
      return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()];
    }
  }

  function updateRamazanNav() {
    const info = ramadanInfo(new Date());
    state.ramazan = info;
    // Üst menü: Ramazan dışında gizli.
    $$(".ramazan-tab").forEach(function (el) {
      el.classList.toggle("hidden", !info.visible);
      el.disabled = !info.visible;
      el.setAttribute("aria-disabled", info.visible ? "false" : "true");
    });
    // Alt menü: her zaman görünür, Ramazan dışında tıklanamaz.
    $$(".ramazan-tab-bottom").forEach(function (el) {
      el.classList.remove("hidden");
      el.disabled = !info.visible;
      el.setAttribute("aria-disabled", info.visible ? "false" : "true");
      el.title = info.visible ? "Ramazan imsakiyesi" : "Ramazan ayında aktif olur";
    });
    // Ramazan bittiği anda İmsak ekranı açıksa Vakitler'e dön.
    if (!info.visible && state.view === "imsak") switchView("times");
    return info;
  }

  function getImsakHero(now) {
    const p = window.Prayer.turkeyParts(now);
    const nowMin = p.minutes + p.seconds / 60;
    const today = window.Prayer.timesForDay(state.city.lat, state.city.lng, p.y, p.m, p.d, state.method);
    const tm = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
    const tmr = window.Prayer.timesForDay(state.city.lat, state.city.lng, tm.getUTCFullYear(), tm.getUTCMonth() + 1, tm.getUTCDate(), state.method);
    const pd = new Date(Date.UTC(p.y, p.m - 1, p.d - 1));
    const yst = window.Prayer.timesForDay(state.city.lat, state.city.lng, pd.getUTCFullYear(), pd.getUTCMonth() + 1, pd.getUTCDate(), state.method);
    const imsak = today.fajr;
    const iftar = today.maghrib;
    let name, targetAbs, prevAbs, isTomorrow = false;
    if (nowMin < imsak) {
      name = "İmsak (Sahur)";
      targetAbs = imsak;
      prevAbs = yst.maghrib - 1440;
    } else if (nowMin < iftar) {
      name = "İftar";
      targetAbs = iftar;
      prevAbs = imsak;
    } else {
      name = "İmsak (Sahur)";
      targetAbs = 1440 + tmr.fajr;
      prevAbs = iftar;
      isTomorrow = true;
    }
    const remaining = Math.max(0, (targetAbs - nowMin) * 60);
    const progress = Math.min(1, Math.max(0, (nowMin - prevAbs) / (targetAbs - prevAbs)));
    return { today: today, nowMin: nowMin, name: name, targetAbs: targetAbs, isTomorrow: isTomorrow, remaining: remaining, progress: progress, imsak: imsak, iftar: iftar };
  }

  function updateImsakHero(now) {
    const h = getImsakHero(now || new Date());
    const p = window.Prayer.turkeyParts(now || new Date());
    let dateStr = "";
    try {
      dateStr = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(p.y, p.m - 1, p.d)));
    } catch (e) {
      dateStr = p.d + " " + MONTHS[p.m - 1] + " " + p.y;
    }
    $("#imsakHeroDate").textContent = dateStr;
    $("#imsakHeroCity").textContent = state.city.name;
    $("#imsakNextLabel").textContent = h.isTomorrow ? "Sıradaki vakit · Yarın" : "Sıradaki vakit";
    $("#imsakNextName").textContent = h.name;
    $("#imsakNextTime").textContent = window.Prayer.formatMinutes(h.targetAbs);
    $("#imsakCountdown").textContent = window.Prayer.formatCountdown(h.remaining);
    $("#imsakProgress").style.width = (h.progress * 100).toFixed(1) + "%";
    $("#imsakPrevLabel").textContent = "Bugün imsak " + window.Prayer.formatMinutes(h.imsak) + " · iftar " + window.Prayer.formatMinutes(h.iftar);
    $("#imsakTodayFajr").textContent = window.Prayer.formatMinutes(h.imsak);
    $("#imsakTodayIftar").textContent = window.Prayer.formatMinutes(h.iftar);
  }

  function renderImsak() {
    const info = updateRamazanNav();
    if (!info || !info.visible) return;
    $("#ramazanPreviewNote").classList.toggle("hidden", !info.preview);
    updateImsakHero(new Date());

    const base = info.todayUTC;
    const startMs = base + info.startOff * 86400000;
    const endMs = base + info.endOff * 86400000;
    $("#imsakTableSub").textContent = state.city.name + " · " + formatUTCDate(startMs) + " – " + formatUTCDate(endMs) + " · " + info.days + " gün";

    let html = '<table class="cal-table"><thead><tr><th>Ramazan</th><th>Tarih</th><th>İmsak</th><th>Güneş</th><th>Öğle</th><th>İkindi</th><th>İftar</th><th>Yatsı</th></tr></thead><tbody>';
    for (let off = info.startOff; off <= info.endOff; off++) {
      const dUTC = base + off * 86400000;
      const dd = new Date(dUTC);
      const y = dd.getUTCFullYear();
      const m = dd.getUTCMonth() + 1;
      const day = dd.getUTCDate();
      const wd = dd.getUTCDay();
      const t = window.Prayer.timesForDay(state.city.lat, state.city.lng, y, m, day, state.method);
      const isToday = off === 0;
      const ramazanDay = off - info.startOff + 1;
      html +=
        '<tr class="ramazan-day' + (isToday ? " today" : "") + '">' +
          "<td>" + ramazanDay + ". gün</td>" +
          "<td>" + day + " " + MONTHS[m - 1] + " " + DAYS_SHORT[wd] + "</td>" +
          '<td class="imsak">' + window.Prayer.formatMinutes(t.fajr) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.sunrise) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.dhuhr) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.asr) + "</td>" +
          '<td class="iftar">' + window.Prayer.formatMinutes(t.maghrib) + "</td>" +
          "<td>" + window.Prayer.formatMinutes(t.isha) + "</td>" +
        "</tr>";
    }
    html += "</tbody></table>";
    $("#imsakTable").innerHTML = html;
  }

  // ---------- Görünüm yönetimi ----------
  function switchView(view) {
    if (view === "imsak" && !(state.ramazan && state.ramazan.visible)) view = "times";
    state.view = view;
    $$(".view").forEach(function (v) {
      v.classList.toggle("active", v.id === "view-" + view);
    });
    $$("[data-view]").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    if (view === "times") { renderTimes(); renderCalendar(); }
    if (view === "imsak") renderImsak();
    if (view === "guide") renderGuide();
    if (view === "verse") { renderVerse(); renderNotifyPanels(); }
    if (view === "settings") { renderSettings(); renderPrayerPanel(); renderNotifyPanels(); }
    mountAds();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------- Zamanlayıcı ----------
  let lastMinute = -1;
  function tick() {
    const p = window.Prayer.turkeyParts(new Date());
    if (p.minutes !== lastMinute) {
      lastMinute = p.minutes;
      renderTimes();
      renderCalendar();
      updateRamazanNav();
      if (state.view === "imsak") renderImsak();
    } else {
      const st = window.Prayer.getStatus(state.city.lat, state.city.lng, state.method);
      updateHero(st);
      if (state.view === "imsak") updateImsakHero(new Date());
    }
  }

  // ---------- Giriş ekranı ----------
  const SPLASH_KEY = "namazvakti_splash_v1";
  function initSplash() {
    const el = $("#splash");
    if (!el) return;
    let seen = false;
    try { seen = sessionStorage.getItem(SPLASH_KEY) === "1"; } catch (e) {}
    if (seen) { el.hidden = true; return; }
    el.hidden = false;
    document.documentElement.classList.add("splash-open");
    const btn = $("#splashStart");
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch (e) {}
      document.documentElement.classList.remove("splash-open");
      el.classList.add("hide");
      setTimeout(function () { el.hidden = true; }, 450);
    }
    if (btn) {
      btn.addEventListener("click", close);
      setTimeout(function () { try { btn.focus(); } catch (e) {} }, 60);
    }
    document.addEventListener("keydown", function (e) {
      if (!el.hidden && (e.key === "Escape" || e.key === "Enter")) close();
    });
  }

  // ---------- Başlat ----------
  function init() {
    initSplash();
    document.addEventListener("click", function (e) {
      const navBtn = e.target.closest("[data-view]");
      if (navBtn && (navBtn.closest("#topnav") || navBtn.closest("#bottomnav"))) {
        switchView(navBtn.dataset.view);
      }
    });
    $("#locBtn").addEventListener("click", openCityModal);
    $("#changeCityBtn").addEventListener("click", openCityModal);
    $("#calToggle").addEventListener("click", function () {
      state.cal.open = !state.cal.open;
      if (state.cal.open && state.cal.y === null) {
        const t = window.Prayer.turkeyParts(new Date());
        state.cal.y = t.y;
        state.cal.m = t.m;
      }
      renderCalendar();
    });
    $("#calPrev").addEventListener("click", function () {
      state.cal.m -= 1;
      if (state.cal.m < 1) { state.cal.m = 12; state.cal.y -= 1; }
      renderCalendar();
    });
    $("#calNext").addEventListener("click", function () {
      state.cal.m += 1;
      if (state.cal.m > 12) { state.cal.m = 1; state.cal.y += 1; }
      renderCalendar();
    });

    bindCityModal();
    renderTimes();
    renderSettings();
    renderPrayerPanel();
    renderGuide();
    renderVerse();
    renderNotifyPanels();
    updateRamazanNav();

    // URL'de görünüm belirtilmişse aç (?view=verse)
    let initialView = "times";
    try {
      const params = new URLSearchParams(window.location.search);
      const v = params.get("view");
      if (v && ["times", "imsak", "guide", "verse", "settings"].indexOf(v) !== -1) initialView = v;
    } catch (e) {}
    if (initialView !== "times") switchView(initialView);
    mountAds();

    // Service worker kaydı
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {});
      });
    }

    // Saatlik güncelleme
    lastMinute = window.Prayer.turkeyParts(new Date()).minutes;
    setInterval(tick, 1000);

    // Bildirim kontrolü: günlük ayet + namaz vakitleri (15 dk önce ve vakit girince)
    function checkNotifications() {
      window.Notify.checkScheduled();
      window.Notify.checkPrayerScheduled(state.city, state.method);
    }
    checkNotifications();
    setInterval(checkNotifications, 15000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) {
        renderTimes();
        checkNotifications();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
