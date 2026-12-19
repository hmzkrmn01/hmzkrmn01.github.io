// Bildirim ve ses yönetimi: günlük ayet bildirimi + namaz vakti bildirimleri.
window.Notify = (function () {
  const VERSE_KEY = "namazvakti_notif_v1";
  const PRAYER_KEY = "namazvakti_prayer_notif_v1";
  const PRAYER_KEYS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const PRAYER_NAMES = { fajr: "İmsak", dhuhr: "Öğle", asr: "İkindi", maghrib: "Akşam", isha: "Yatsı" };
  const WINDOW_MIN = 5; // olayın kaç dakika gecikmesine kadar tetikleneceği

  // ---------- Ayet bildirimi ayarları ----------
  function load() {
    try {
      const raw = localStorage.getItem(VERSE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        return { enabled: !!s.enabled, time: s.time || "09:00", lastDate: s.lastDate || "" };
      }
    } catch (e) {}
    return { enabled: false, time: "09:00", lastDate: "" };
  }

  function save(s) {
    try { localStorage.setItem(VERSE_KEY, JSON.stringify(s)); } catch (e) {}
  }

  // ---------- Namaz bildirimi ayarları ----------
  function loadPrayer() {
    const def = { enabled: false, pre15: true, sound: true, soundType: "ezan", fired: {} };
    try {
      const raw = localStorage.getItem(PRAYER_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        return {
          enabled: !!s.enabled,
          pre15: s.pre15 !== undefined ? !!s.pre15 : true,
          sound: s.sound !== undefined ? !!s.sound : true,
          soundType: "ezan",
          fired: s.fired && typeof s.fired === "object" ? s.fired : {}
        };
      }
    } catch (e) {}
    return def;
  }

  function savePrayer(s) {
    try { localStorage.setItem(PRAYER_KEY, JSON.stringify(s)); } catch (e) {}
  }

  // ---------- Temel bildirim işlemleri ----------
  function supported() {
    return typeof window !== "undefined" && "Notification" in window;
  }

  function permission() {
    return supported() ? Notification.permission : "unsupported";
  }

  async function requestPermission() {
    if (!supported()) return "unsupported";
    try {
      await Notification.requestPermission();
    } catch (e) {}
    // Bazı tarayıcılar izin istemi "granted" dönse bile izni vermez;
    // bu yüzden gerçek izin durumunu döndür.
    return Notification.permission;
  }

  async function swRegistration() {
    if (!("serviceWorker" in navigator)) return null;
    try {
      return await navigator.serviceWorker.ready;
    } catch (e) {
      return null;
    }
  }

  async function registerPeriodicSync() {
    if (!("serviceWorker" in navigator) || !("periodicSync" in window)) return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      const status = await navigator.permissions.query({ name: "periodic-background-sync" });
      if (status.state === "granted") {
        await reg.periodicSync.register("daily-verse", { minInterval: 24 * 60 * 60 * 1000 });
        return true;
      }
    } catch (e) {}
    return false;
  }

  async function showNotification(title, options) {
    if (!supported() || Notification.permission !== "granted") return false;
    try {
      const reg = await swRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, options);
        return true;
      }
    } catch (e) {}
    try {
      const n = new Notification(title, options);
      n.onclick = function () {
        window.focus();
        n.close();
      };
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- Ayet bildirimi ----------
  async function show(verse, force) {
    const body = verse.meal.length > 160 ? verse.meal.slice(0, 157) + "…" : verse.meal;
    return showNotification("Günün Ayeti", {
      body: body + " (" + verse.ref + ")",
      tag: "gunluk-ayet",
      renotify: !!force,
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      lang: "tr",
      data: { url: "./?view=verse" }
    });
  }

  function todayKey() {
    return window.Prayer.turkeyDateKey(new Date());
  }

  function verseIndexForDate(date) {
    const p = window.Prayer.turkeyParts(date || new Date());
    const days = Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000);
    const list = window.VERSES || [];
    if (!list.length) return 0;
    return ((days % list.length) + list.length) % list.length;
  }

  async function checkScheduled() {
    const s = load();
    if (!s.enabled || permission() !== "granted") return false;
    const now = window.Prayer.turkeyParts(new Date());
    const today = window.Prayer.turkeyDateKey(new Date());
    if (s.lastDate === today) return false;
    const parts = s.time.split(":");
    const target = parseInt(parts[0], 10) * 60 + (parseInt(parts[1], 10) || 0);
    const diff = now.minutes - target;
    if (diff < 0) return false;
    s.lastDate = today;
    save(s);
    if (diff > 180) return false;
    const idx = verseIndexForDate(new Date());
    const verse = window.VERSES[idx];
    if (verse) await show(verse, false);
    return true;
  }

  // ---------- Ses (ezan kaydı veya dahili zil) ----------
  let audioEl = null;
  let audioCtx = null;

  function ezanUrl() {
    if (window.APP_CONFIG && window.APP_CONFIG.ezanUrl) return window.APP_CONFIG.ezanUrl;
    return "./assets/ezan.mp3";
  }

  function getAudio() {
    if (audioEl) return audioEl;
    if (typeof Audio === "undefined") return null;
    try {
      audioEl = new Audio(ezanUrl());
      audioEl.preload = "auto";
    } catch (e) {
      audioEl = null;
    }
    return audioEl;
  }

  function getCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) {
      try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    }
    return audioCtx;
  }

  // Tarayıcılar sesi kullanıcı tıklamasından sonra açmaya izin verir.
  function unlockAudio() {
    try {
      const c = getCtx();
      if (c && c.state === "suspended") c.resume();
    } catch (e) {}
    try {
      const a = getAudio();
      if (a) a.load();
    } catch (e) {}
  }

  // Dahili zil sesi: kısa, yumuşak bir melodi (Web Audio ile üretilir).
  function playChime() {
    return new Promise(function (resolve) {
      try {
        const c = getCtx();
        if (!c) return resolve(false);
        if (c.state === "suspended") c.resume();
        const notes = [
          [0.0, 523.25], [0.45, 659.25], [0.9, 783.99],
          [1.5, 659.25], [1.95, 783.99], [2.4, 1046.5]
        ];
        const t0 = c.currentTime + 0.05;
        notes.forEach(function (n) {
          const osc = c.createOscillator();
          const g = c.createGain();
          osc.type = "sine";
          osc.frequency.value = n[1];
          g.gain.setValueAtTime(0.0001, t0 + n[0]);
          g.gain.exponentialRampToValueAtTime(0.26, t0 + n[0] + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[0] + 1.1);
          osc.connect(g);
          g.connect(c.destination);
          osc.start(t0 + n[0]);
          osc.stop(t0 + n[0] + 1.25);
        });
        setTimeout(function () { resolve(true); }, 3300);
      } catch (e) {
        resolve(false);
      }
    });
  }

  // Ezan kaydı varsa onu çalar; kayıt yoksa açılamazsa dahili zile düşer.
  async function playEzan(soundType) {
    if (soundType === "chime") return playChime();
    try {
      const a = getAudio();
      if (!a) return playChime();
      a.pause();
      a.currentTime = 0;
      await a.play();
      return true;
    } catch (e) {
      return playChime();
    }
  }

  // ---------- Namaz vakti bildirimleri ----------
  async function firePrayerEvent(ev, s) {
    const name = PRAYER_NAMES[ev.key];
    const timeStr = window.Prayer.formatMinutes(ev.mins);
    let title;
    let body;
    if (ev.kind === "pre") {
      title = ev.key === "fajr" ? "İmsak vaktine 15 dakika kaldı" : name + " namazına 15 dakika kaldı";
      body = "Vakit: " + timeStr + ". Abdest alıp hazırlanabilirsiniz.";
    } else if (ev.key === "fajr") {
      title = "İmsak vakti geldi";
      body = "Vakit: " + timeStr + ". Sabah namazı vakti başladı.";
    } else {
      title = name + " namazı vakti geldi";
      body = "Vakit: " + timeStr + ". Namazınızı kılmayı unutmayın.";
    }
    if (ev.kind === "now" && s.sound) {
      playEzan(s.soundType);
    }
    if (permission() === "granted") {
      await showNotification(title, {
        body: body,
        tag: "namaz-" + ev.key + "-" + ev.kind,
        renotify: true,
        icon: "./icons/icon-192.png",
        badge: "./icons/icon-192.png",
        lang: "tr",
        data: { url: "./?view=times" }
      });
    }
  }

  // Vakitlerden 15 dk önce ve vakit girince birer kez bildirim/ses üretir.
  // nowDate parametresi test için verilebilir.
  async function checkPrayerScheduled(city, method, nowDate) {
    const s = loadPrayer();
    if (!s.enabled || !city) return false;
    const now = nowDate || new Date();
    const p = window.Prayer.turkeyParts(now);
    const nowMin = p.minutes + p.seconds / 60;
    const todayKeyStr = window.Prayer.turkeyDateKey(now);
    const today = window.Prayer.timesForDay(city.lat, city.lng, p.y, p.m, p.d, method);
    const tm = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
    const tomorrow = window.Prayer.timesForDay(city.lat, city.lng, tm.getUTCFullYear(), tm.getUTCMonth() + 1, tm.getUTCDate(), method);

    const done = (s.fired && s.fired[todayKeyStr]) ? s.fired[todayKeyStr].slice() : [];
    const candidates = [];
    PRAYER_KEYS.forEach(function (k) {
      if (s.pre15 && today[k] - 15 >= 0) {
        candidates.push({ id: k + ":pre", absMin: today[k] - 15, key: k, kind: "pre", mins: today[k] });
      }
      candidates.push({ id: k + ":now", absMin: today[k], key: k, kind: "now", mins: today[k] });
    });
    // Yarınki imsak için 15 dk önce hatırlatması bugüne denk gelebilir.
    if (s.pre15) {
      candidates.push({ id: "tomorrowfajr:pre", absMin: tomorrow.fajr + 1440 - 15, key: "fajr", kind: "pre", mins: tomorrow.fajr + 1440 });
    }

    let firedAny = false;
    for (let i = 0; i < candidates.length; i++) {
      const ev = candidates[i];
      if (ev.absMin < 0) continue;
      const diff = nowMin - ev.absMin;
      if (diff < 0 || diff >= WINDOW_MIN) continue;
      if (done.indexOf(ev.id) !== -1) continue;
      done.push(ev.id);
      firedAny = true;
      await firePrayerEvent(ev, s);
    }

    if (firedAny) {
      s.fired = {};
      s.fired[todayKeyStr] = done;
      savePrayer(s);
    }
    return firedAny;
  }

  return {
    // ayet
    load: load,
    save: save,
    show: show,
    todayKey: todayKey,
    verseIndexForDate: verseIndexForDate,
    checkScheduled: checkScheduled,
    // namaz
    loadPrayer: loadPrayer,
    savePrayer: savePrayer,
    checkPrayerScheduled: checkPrayerScheduled,
    // ortak
    supported: supported,
    permission: permission,
    requestPermission: requestPermission,
    registerPeriodicSync: registerPeriodicSync,
    unlockAudio: unlockAudio,
    playChime: playChime,
    playEzan: playEzan,
    PRAYER_NAMES: PRAYER_NAMES
  };
})();
