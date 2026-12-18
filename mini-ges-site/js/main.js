/* MINI GES — interaction layer. No animation library: motion is CSS (transitions, keyframes,
   scroll-driven where supported); this file only switches states, plays media near the viewport,
   runs the calculator and the enquiry form. Every text is visible without it. */
document.documentElement.classList.add('js-on');

// Site root, derived from this script's URL: works for /, /ru/, /en/ and sub-path hosting.
const SITE_BASE = (() => {
  const src = document.currentScript && document.currentScript.src;
  return src ? new URL('../', src).href : new URL('./', location.href).href;
})();

// UI strings created by script (static text is localised at build time, see tools/i18n.py)
const LANG = ['ru', 'en', 'zh'].includes(document.documentElement.lang) ? document.documentElement.lang : 'uz';
const L = {
  uz: {
    offline: "Internet yo'q — saqlangan versiya ko'rsatilmoqda", online: 'Internet tiklandi',
    calcAdded: "Hisob-kitob arizaga qo'shildi", leadCopied: "Ariza matni nusxalandi: messenjerga qo'ying", copyFail: "Nusxalab bo'lmadi — matnni belgilab oling", sending: 'Yuborilmoqda…',
    errWrap: list => `Iltimos, ${list} kiriting.`, errName: 'ismingizni', errPhone: 'telefon raqamingizni (kamida 9 raqam)', errRegion: 'hududni',
    leadHello: "Assalomu alaykum! Mini-GES loyihasi bo'yicha ariza.", fName: 'Ism', fPhone: 'Telefon', fRegion: 'Hudud', fSource: "Yo'nalish", fMsg: 'Izoh',
    calcMsg: (q, h, p, e) => `Kalkulyator: Q = ${q} m³/s, H = ${h} m → taxminan ${p} kVt, ${e} kVt·soat/yil.`,
    uQ: ' m³/s', uH: ' m', usdM: ' mln $', usdK: ' ming $', yr: ' yil',
    rSell: 'Tarmoqqa sotishdan yillik tushum (yalpi)', rSave: "O'zingiz ishlatsangiz yiliga tejaladi",
  },
  ru: {
    offline: 'Нет интернета — показана сохранённая версия', online: 'Интернет восстановлен',
    calcAdded: 'Расчёт добавлен в заявку', leadCopied: 'Текст заявки скопирован — вставьте в мессенджер', copyFail: 'Не удалось скопировать — выделите текст вручную', sending: 'Отправляем…',
    errWrap: list => `Пожалуйста, укажите ${list}.`, errName: 'имя', errPhone: 'номер телефона (не меньше 9 цифр)', errRegion: 'регион',
    leadHello: 'Здравствуйте! Заявка по проекту мини-ГЭС.', fName: 'Имя', fPhone: 'Телефон', fRegion: 'Регион', fSource: 'Направление', fMsg: 'Комментарий',
    calcMsg: (q, h, p, e) => `Калькулятор: Q = ${q} м³/с, H = ${h} м → примерно ${p} кВт, ${e} кВт·ч/год.`,
    uQ: ' м³/с', uH: ' м', usdM: ' млн $', usdK: ' тыс. $', yr: ' г.',
    rSell: 'Выручка от продажи в сеть за год (валовая)', rSave: 'Экономия за год при собственном потреблении',
  },
  en: {
    offline: 'No internet — showing the saved version', online: 'Back online',
    calcAdded: 'Estimate added to your enquiry', leadCopied: 'Enquiry text copied — paste it into a messenger', copyFail: 'Could not copy — please select the text', sending: 'Sending…',
    errWrap: list => `Please enter ${list}.`, errName: 'your name', errPhone: 'your phone number (at least 9 digits)', errRegion: 'your region',
    leadHello: 'Hello! An enquiry about a small hydropower project.', fName: 'Name', fPhone: 'Phone', fRegion: 'Region', fSource: 'Type', fMsg: 'Comment',
    calcMsg: (q, h, p, e) => `Calculator: Q = ${q} m³/s, H = ${h} m → about ${p} kW, ${e} kWh/year.`,
    uQ: ' m³/s', uH: ' m', usdM: ' mln $', usdK: 'k $', yr: ' yrs',
    rSell: 'Gross yearly revenue from selling to the grid', rSave: 'Yearly saving if you use the power yourself',
  },
  zh: {
    offline: '无网络连接，显示已保存的版本', online: '网络已恢复',
    calcAdded: '测算结果已加入申请', leadCopied: '申请内容已复制，可粘贴到聊天软件', copyFail: '无法复制，请手动选择文字', sending: '正在发送…',
    errWrap: list => `请填写${list}。`, errName: '您的姓名', errPhone: '电话号码（至少 9 位数字）', errRegion: '所在地区',
    leadHello: '您好！咨询小水电站项目。', fName: '姓名', fPhone: '电话', fRegion: '地区', fSource: '方向', fMsg: '备注',
    calcMsg: (q, h, p, e) => `测算：Q = ${q} m³/s，H = ${h} m → 约 ${p} 千瓦，${e} 千瓦时/年。`,
    uQ: ' m³/s', uH: ' m', usdM: ' 百万美元', usdK: ' 千美元', yr: ' 年',
    rSell: '售电年收入（毛收入）', rSave: '自用每年节省电费',
  },
}[LANG];

(function mainGES() {
  'use strict';

  // ------------------------------------------------------------------ config
  const CALC = { eff: 0.8, load: 0.9, household: 2200, co2: 0.77, coal: 0.4, capex: [1700, 2500], usd: 12700 };   // capex: $ per kW on our own plants; kg per kWh
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => matchMedia('(min-width: 900px)').matches;
  const conn = navigator.connection || {};
  // data saver / 2G / weak device: photos instead of clips, no 3D unless asked
  const lite = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '') || (navigator.deviceMemory || 8) <= 2;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fmt = (n, d = 0) => Number(n).toLocaleString({ en: 'en-US', zh: 'zh-CN' }[LANG] || 'ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ /g, ' ');
  const io = (cb, opts) => new IntersectionObserver(cb, opts);
  if (reduced) root.classList.add('reduced');

  // ------------------------------------------------------------------ loading state: shimmer over the poster + bar (CSS .ld)
  // busy(box) → { pct(0..1), done() }. Several waits can share a box (poster + clip); the layer fades when all are done.
  function busy(box) {
    let st = box._ld;
    if (!st) {
      const el = document.createElement('span');
      el.className = 'ld'; el.setAttribute('aria-hidden', 'true'); el.appendChild(document.createElement('i'));
      box.appendChild(el);
      st = box._ld = { n: 0, el };
    }
    st.n++;
    let over = false;
    return {
      pct(p) { if (over || !(p >= 0)) return; st.el.classList.add('has-p'); st.el.style.setProperty('--p', Math.min(1, p).toFixed(3)); },
      done() {
        if (over) return;
        over = true;
        if (--st.n > 0) return;
        st.el.classList.add('done');
        if (box._ld === st) box._ld = null;
        setTimeout(() => st.el.remove(), 500);
      },
    };
  }
  // a poster that has not arrived yet (slow network) shows the state instead of an empty grey box
  function waitPoster(img, box) {
    if (!img || img.complete) return;
    const watch = () => {
      if (img.complete) return;
      const b = busy(box);
      img.addEventListener('load', b.done, { once: true });
      img.addEventListener('error', b.done, { once: true });
    };
    if (img.loading !== 'lazy') return watch();
    io(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); watch(); } }, { rootMargin: '200px 0px' }).observe(box);
  }
  waitPoster($('.hero__poster'), $('.hero__media'));
  $$('.plant__photo').forEach(img => waitPoster(img, img.parentElement));
  // the footer is skipped during load (CSS); lay it out once the page is idle, not mid-scroll
  const foot = $('.foot');
  if (foot) {
    const idle = window.requestIdleCallback || (fn => setTimeout(fn, 1));
    const ready = () => idle(() => foot.classList.add('is-ready'), { timeout: 2000 });
    if (document.readyState === 'complete') setTimeout(ready, 800);
    else addEventListener('load', () => setTimeout(ready, 800), { once: true });
  }

  // ------------------------------------------------------------------ media: clips play only on screen, never on data saver
  // A clip is fetched the first time it is needed (phone-size file under 900 px), AV1 WebM where it decodes smoothly,
  // otherwise MP4. One clip downloads at a time: the one on screen first, the next when it has arrived.
  const AV1 = 'video/webm; codecs="av01.0.08M.08"';
  let av1Check = null;
  const canAv1 = () => av1Check || (av1Check = (async () => {
    if (!document.createElement('video').canPlayType(AV1)) return false;
    if (!navigator.mediaCapabilities) return true;
    try {
      const r = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: AV1, width: wide() ? 1920 : 1280, height: wide() ? 1080 : 720, bitrate: 2e6, framerate: 30 } });
      return r.supported && r.smooth;
    } catch (e) { return true; }
  })());
  const lane = { busy: false, wait: [] };
  const takeLane = (fn) => { if (lane.busy) lane.wait.push(fn); else { lane.busy = true; fn(); } };
  const freeLane = () => { const next = lane.wait.shift(); if (next) next(); else lane.busy = false; };

  // pre: a loading state already shown for this box. force: the visitor asked for it (plays even on data saver)
  function clip(video, pre = null, force = false) {
    if (!video || (!force && (lite || reduced))) return { play() {}, pause() {} };
    const box = video.parentElement, d = video.dataset;
    let state = 0, wanted = false, ld = null;            // 0 idle · 1 waiting for the lane · 2 fetching or ready
    const go = () => {
      const p = video.play();
      if (p && p.catch) p.catch(() => { if (ld) ld.done(); /* autoplay refused: the still stays */ });
    };
    const start = () => {
      if (!wanted) { state = 0; if (ld) { ld.done(); ld = null; } freeLane(); return; }   // scrolled away while queued
      state = 2;
      let freed = false;
      const release = () => {
        if (freed) return;
        freed = true; clearTimeout(cap); clearInterval(poll);
        ['progress', 'suspend', 'canplaythrough'].forEach(t => video.removeEventListener(t, arrived));
        freeLane();
      };
      // arrived: fully buffered, or the browser stopped fetching with enough to play
      const arrived = (e) => {
        if (video.readyState >= 3 && (video.networkState === 1 || (e && e.type === 'suspend'))) return release();
        try { if (video.duration > 0 && video.buffered.end(video.buffered.length - 1) >= video.duration - 0.3) release(); } catch (x) { /* nothing buffered yet */ }
      };
      const share = () => {
        try { if (video.duration > 0 && video.buffered.length) ld.pct(video.buffered.end(video.buffered.length - 1) / video.duration); } catch (x) { /* ignore */ }
      };
      const cap = setTimeout(release, 12000), poll = setInterval(arrived, 400);   // a very slow clip must not hold the lane
      ['progress', 'suspend', 'canplaythrough'].forEach(t => video.addEventListener(t, arrived));
      video.addEventListener('progress', share);
      video.addEventListener('loadedmetadata', share);
      video.addEventListener('playing', () => { share(); video.classList.add('is-playing'); ld.done(); }, { once: true });
      // data-src is relative to the page (build.py prefixes ../ on /ru/ /en/ /zh/), so resolve it against the page,
      // not SITE_BASE (that gave /assets/… on the language pages: a 404, the film never played there)
      const here = (p) => new URL(p, document.baseURI).href;
      const mp4 = here(wide() ? d.src : d.srcSm || d.src);
      let onAv1 = false;
      video.addEventListener('error', () => {
        if (onAv1) { onAv1 = false; video.src = mp4; if (wanted) go(); return; }   // AV1 failed to load or decode: MP4
        ld.done(); release();                                                        // the poster stays
      });
      canAv1().then((ok) => {
        const av1 = wide() ? d.av1 : d.av1Sm || d.av1;
        onAv1 = !!(ok && av1);
        video.preload = 'auto';
        video.src = onAv1 ? here(av1) : mp4;
        if (wanted) go();
      });
    };
    return {
      play() {
        wanted = true;
        if (state === 2) go();
        else if (state === 0) { state = 1; ld = pre || busy(box); pre = null; takeLane(start); }
      },
      pause() { wanted = false; if (state === 2) video.pause(); },
    };
  }
  // The hero film: the real canal plays by itself once the still (the LCP) has arrived, muted, only while on
  // screen. On data saver / 2G / reduced motion it waits for "Videoni ko'rish".
  const heroFilm = $('.hero__film'), heroPlay = $('.hero__play'), heroStill = $('.hero__poster');
  if (heroFilm) {
    const film = clip(heroFilm, null, true);
    let watching = false, onScreen = true;
    const start = () => { watching = true; $('#hero').classList.add('is-film'); if (onScreen && !document.hidden) film.play(); };
    io(([e]) => { onScreen = e.isIntersecting; if (watching) (onScreen && !document.hidden ? film.play() : film.pause()); }).observe(heroFilm.parentElement);
    document.addEventListener('visibilitychange', () => { if (watching) (onScreen && !document.hidden ? film.play() : film.pause()); });
    if (heroPlay) heroPlay.addEventListener('click', () => { heroFilm.controls = true; start(); track('video'); });
    if (!lite && !reduced) {
      const go = () => setTimeout(start, 200);
      if (!heroStill || heroStill.complete) go();
      else { heroStill.addEventListener('load', go, { once: true }); heroStill.addEventListener('error', go, { once: true }); }
    }
  }

  // ------------------------------------------------------------------ "how": four film steps (18.12)
  // Wide screens: the section is tall, its picture stays pinned; scroll progress picks the step, the new film
  // wipes in from below and only the current one plays. Phones: plain stacked cards with stills (CSS).
  const how = $('.how');
  if (how) {
    const figs = $$('.how__f', how), steps = $$('.how__steps li', how), dots = $$('.sec__dots circle', how);
    const films = figs.map(f => clip($('video', f)));
    let cur = -1, onScreen = false;
    const go = (i) => {
      if (i === cur) return;
      figs.forEach((f, k) => { f.classList.toggle('is-on', k === i); f.classList.toggle('was-on', k < i); });
      steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
      dots.forEach((d, k) => d.classList.toggle('is-on', k <= i));
      films.forEach((c, k) => (k === i && onScreen && wide() && !document.hidden ? c.play() : c.pause()));
      cur = i;
    };
    const pick = () => {
      if (!wide()) return go(0);
      const r = how.getBoundingClientRect(), span = r.height - innerHeight;
      go(Math.min(figs.length - 1, Math.floor(clamp(-r.top / Math.max(1, span), 0, 0.999) * figs.length)));
    };
    io(([e]) => { onScreen = e.isIntersecting; const c = cur; cur = -1; go(Math.max(0, c)); }, { threshold: .2 }).observe(how);
    addEventListener('scroll', () => requestAnimationFrame(pick), { passive: true });
    addEventListener('resize', pick, { passive: true });
    pick();
  }

  // ------------------------------------------------------------------ the two ways: a link that names one picks it in the form
  $$('[data-path]').forEach((a) => a.addEventListener('click', () => {
    const r = document.querySelector(`input[name="source"][value="${a.dataset.path}"]`);
    if (r) r.checked = true;
  }));

  // ------------------------------------------------------------------ "inside": each film plays only while on screen
  $$('.wall__item video, .plant__film').forEach(v => {
    if (v.dataset.poster) v.poster = v.dataset.poster;
    const c = clip(v);
    io(([e]) => { e.isIntersecting && !document.hidden ? c.play() : c.pause(); }, { threshold: .35 }).observe(v);
  });

  // ------------------------------------------------------------------ live energy counter (Ulug'nor GES)
  // Estimate from the station's real annual output (5.2 GWh) since the opening on 29 August 2024.
  const LIVE = { start: Date.parse('2024-08-29T12:00:00+05:00'), perSec: 5.2e6 / (365.25 * 86400), co2: CALC.co2 / 1000, coal: CALC.coal / 1000 };
  const liveKwh = $$('[data-live-kwh]'), liveCo2 = $$('[data-live-co2]'), liveCoal = $$('[data-live-coal]');
  // On load the figures count up from zero (1.2 s), then tick once a second. Each number box keeps its final
  // width from the start, so the unit next to it never moves (no layout shift).
  const INTRO = reduced ? 0 : 1200, T0 = performance.now();
  const full0 = () => (Date.now() - LIVE.start) / 1000 * LIVE.perSec;
  // the hero meter: each digit a strip 0–9 that rolls to its value (transform only); the text stays for readers
  function drum(el, str) {
    if (!el._cols) {
      el.setAttribute('aria-label', str);
      el.textContent = '';
      el._cols = [];
      for (const ch of str) {
        if (!/\d/.test(ch)) { const g = document.createElement('span'); g.className = 'drum__gap'; el.appendChild(g); continue; }
        const d = document.createElement('span'), col = document.createElement('span');
        d.className = 'drum__d'; d.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 10; i++) { const n = document.createElement('i'); n.textContent = i; col.appendChild(n); }
        d.appendChild(col); el.appendChild(d); el._cols.push(col);
        col.style.transform = 'translateY(0)';
      }
      el.offsetHeight;   // start from zero, then roll
    }
    const digits = str.replace(/\D/g, '');
    if (digits.length !== el._cols.length) { el._cols = null; return drum(el, str); }
    el._cols.forEach((c, i) => { c.style.transform = `translateY(${-digits[i]}em)`; });
    el.setAttribute('aria-label', str);
  }
  const tickLive = () => {
    if (document.hidden) return;
    const k = INTRO ? Math.min(1, (performance.now() - T0) / INTRO) : 1;
    const kwh = (Date.now() - LIVE.start) / 1000 * LIVE.perSec * (1 - Math.pow(1 - k, 3));
    liveKwh.forEach((el) => { if (el.classList.contains('drum')) drum(el, fmt(Math.floor(full0()))); else el.textContent = fmt(Math.floor(kwh)); });
    liveCo2.forEach((el) => { el.textContent = fmt(kwh * LIVE.co2); });
    liveCoal.forEach((el) => { el.textContent = fmt(kwh * LIVE.coal); });
  };
  if (liveKwh.length) {
    const fixed = [...liveKwh.filter(el => !el.classList.contains('drum')), ...liveCo2, ...liveCoal];
    fixed.forEach((el) => { el.classList.add('live-num'); });
    if (INTRO) {
      // the final figures (a little ahead) first: measure them, pin the widths, then count up
      const full = (Date.now() - LIVE.start) / 1000 * LIVE.perSec * 1.0001;
      liveKwh.forEach((el) => { if (!el.classList.contains('drum')) el.textContent = fmt(Math.floor(full)); });
      liveCo2.forEach((el) => { el.textContent = fmt(full * LIVE.co2); });
      liveCoal.forEach((el) => { el.textContent = fmt(full * LIVE.coal); });
      fixed.forEach((el) => { el.style.minWidth = Math.ceil(el.getBoundingClientRect().width) + 'px'; });
      const intro = setInterval(() => { tickLive(); if (performance.now() - T0 > INTRO) clearInterval(intro); }, 40);
    }
    tickLive();
    setInterval(tickLive, reduced ? 10000 : 1000);
  }

  // ------------------------------------------------------------------ chronicle: the canal under the photos fills as you swipe
  const strip = $('#chronTrack');
  if (strip) {
    const fill = $('#chronFill'), prev = $('.chron__nav [data-dir="-1"]'), next = $('.chron__nav [data-dir="1"]');
    const sync = () => {
      const max = strip.scrollWidth - strip.clientWidth;
      const p = max > 0 ? strip.scrollLeft / max : 1;
      fill.style.setProperty('--p', (0.08 + p * 0.92).toFixed(3));
      if (prev) prev.disabled = strip.scrollLeft < 4;
      if (next) next.disabled = strip.scrollLeft > max - 4;
    };
    strip.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    addEventListener('resize', sync, { passive: true });
    sync();
    $$('.chron__nav [data-dir]').forEach((b) => b.addEventListener('click', () => {
      const item = $('.ci', strip);
      strip.scrollBy({ left: +b.dataset.dir * (item.offsetWidth + 16) * (wide() ? 2 : 1), behavior: reduced ? 'auto' : 'smooth' });
    }));
  }

  // ------------------------------------------------------------------ calculator
  const inQ = $('#inQ'), inH = $('#inH'), inT = $('#inT');
  let lastCalc = null;
  if (inQ) {
    const out = { P: $('#rP'), E: $('#rE'), R: $('#rR'), Hh: $('#rHh'), C: $('#rC'), Cap: $('#rCap'), Pay: $('#rPay') };
    const rig = $('#rigWrap'), water = $('#rigWater'), PMAX = 9.81 * 10 * 30 * CALC.eff;
    // the rotor spins only while the rig is on screen
    io(([e]) => rig.classList.toggle('is-run', e.isIntersecting)).observe(rig);
    const shown = { P: 0, E: 0, R: 0, Hh: 0, C: 0 };
    let from = null, target = null, t0 = 0, raf = 0;
    const fillRange = (el) => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
    const render = () => {
      out.P.textContent = fmt(shown.P, shown.P < 100 ? 1 : 0);
      out.E.textContent = fmt(shown.E);
      out.R.textContent = fmt(shown.R, shown.R < 100 ? 1 : 0);
      out.Hh.textContent = fmt(shown.Hh);
      out.C.textContent = fmt(shown.C, shown.C < 100 ? 1 : 0);
      // project cost and payback from our own plants' price per kW (a range, not a quote)
      const [lo, hi] = CALC.capex.map(c => shown.P * c);
      out.Cap.textContent = shown.P > 0 ? (hi >= 1e6 ? fmt(lo / 1e6, 1) + '–' + fmt(hi / 1e6, 1) + L.usdM : fmt(lo / 1000) + '–' + fmt(hi / 1000) + L.usdK) : '—';
      out.Pay.textContent = shown.R > 0 ? fmt(lo * CALC.usd / (shown.R * 1e6), 1) + '–' + fmt(hi * CALC.usd / (shown.R * 1e6), 1) + L.yr : '—';
    };
    const step = (now) => {
      const k = clamp((now - t0) / 700, 0, 1), e = 1 - Math.pow(1 - k, 3);
      Object.keys(shown).forEach((key) => { shown[key] = from[key] + (target[key] - from[key]) * e; });
      render();
      raf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    const calc = (animate) => {
      const Q = clamp(+inQ.value || 0.1, 0.1, 10), H = clamp(+inH.value || 1, 1, 30), T = clamp(Math.round(+inT.value || 0), 0, 10000);
      $('#rRl').textContent = T === 1000 ? L.rSell : L.rSave;
      const P = 9.81 * Q * H * CALC.eff, E = P * 8760 * CALC.load;
      target = { P, E, R: (E * T) / 1e6, Hh: E / CALC.household, C: (E * CALC.co2) / 1000 };
      lastCalc = { Q, H, ...target };
      $('#outQ').textContent = fmt(Q, 1) + L.uQ;
      $('#outH').textContent = fmt(H, H % 1 ? 1 : 0) + L.uH;
      fillRange(inQ); fillRange(inH);
      // the rig: water depth follows Q, the fall follows H, rotor speed and the bolt follow P
      const depth = 14 + (Q / 10) * 96;
      water.setAttribute('y', String(160 - depth)); water.setAttribute('height', String(depth));
      rig.style.setProperty('--fw', (3 + (Q / 10) * 12).toFixed(1));
      const share = Math.sqrt(clamp(P / PMAX, 0, 1));
      rig.style.setProperty('--spin', (2.6 - share * 2.35).toFixed(2) + 's');
      rig.style.setProperty('--glow', (0.25 + share * 0.75).toFixed(2));
      $('#rigH').textContent = 'H = ' + fmt(H, H % 1 ? 1 : 0) + L.uH;
      if (!animate || reduced) { Object.assign(shown, target); render(); return; }
      from = { ...shown }; t0 = performance.now();
      if (!raf) raf = requestAnimationFrame(step);
    };
    [inQ, inH, inT].forEach(el => el.addEventListener('input', () => calc(true)));
    const tariffs = $$('.tariff');
    const syncTariff = () => tariffs.forEach(b => b.classList.toggle('is-on', +b.dataset.t === +inT.value));
    tariffs.forEach(b => b.addEventListener('click', () => { inT.value = b.dataset.t; syncTariff(); calc(true); }));
    inT.addEventListener('input', syncTariff);
    inT.addEventListener('change', () => { inT.value = clamp(Math.round(+inT.value || 0), 0, 10000); syncTariff(); calc(true); });
    calc(false);
    $('#calcSend').addEventListener('click', () => {
      const c = lastCalc;
      $('#fMsg').value = L.calcMsg(fmt(c.Q, 1), fmt(c.H, 1), fmt(c.P), fmt(c.E));
      $('#contact').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(() => $('#fName').focus({ preventScroll: true }), 700);
      toast(L.calcAdded);
      track('calc');
    });
  }

  // ------------------------------------------------------------------ industry news: topic filter + "show more"
  const news = $('#news'), newsList = $('#newsList');
  if (news && newsList) {
    const cards = $$('.ncard', newsList), chips = $$('.nchip', news), moreBtn = $('#newsMore');
    let expanded = false, topic = 'all';
    const apply = () => {
      cards.forEach(c => c.classList.toggle('is-out', topic !== 'all' && c.dataset.tag !== topic));
      news.classList.toggle('is-all', topic !== 'all' || expanded);
      if (moreBtn) moreBtn.hidden = topic !== 'all';
    };
    chips.forEach(chip => chip.addEventListener('click', () => {
      topic = chip.dataset.tag;
      chips.forEach((c) => { c.classList.toggle('is-on', c === chip); c.setAttribute('aria-pressed', String(c === chip)); });
      apply();
    }));
    if (moreBtn) {
      const label = $('span', moreBtn), moreText = label.textContent;
      moreBtn.addEventListener('click', () => {
        expanded = !expanded;
        moreBtn.setAttribute('aria-expanded', String(expanded));
        label.textContent = expanded ? moreBtn.dataset.less : moreText;
        apply();
      });
    }
  }

  // ------------------------------------------------------------------ analytics (Yandex Metrika)
  // Off until YM_ID is set: then the counter loads after the page and key actions count as goals.
  const YM_ID = 0;
  function track(goal) { if (YM_ID && window.ym) window.ym(YM_ID, 'reachGoal', goal); }
  if (YM_ID) {
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    window.ym(YM_ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true });
    const tag = document.createElement('script'); tag.async = true; tag.src = 'https://mc.yandex.ru/metrika/tag.js';
    addEventListener('load', () => document.head.appendChild(tag), { once: true });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]'); if (!a) return;
      if (a.href.startsWith('tel:')) track('call'); else if (a.hostname === 't.me') track('telegram');
    });
  }

  // ------------------------------------------------------------------ toast + copy
  const toastEl = $('#toast');
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }
  const copyText = text => (navigator.clipboard && navigator.clipboard.writeText
    ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false));
  addEventListener('offline', () => toast(L.offline));
  addEventListener('online', () => toast(L.online));

  // ------------------------------------------------------------------ enquiry form → our Telegram bot (tools/ariza), else a Telegram chat with the text ready
  // Cloudflare Worker address once it is deployed (tools/ariza/README.md); empty: the Telegram chat way only.
  const LEAD_API = '';
  const form = $('#leadForm');
  if (form) {
    const err = $('#leadErr'), ok = $('#leadOk'), txt = $('#leadText'), send = $('#leadSend');
    const fields = { name: $('#fName'), phone: $('#fPhone'), region: $('#fRegion') };
    // which texts are shown: "bot" (the lead goes straight to us) or "tg" (the visitor sends it in Telegram)
    const via = (scope, mode) => $$('[data-via]', scope).forEach((el) => { el.hidden = el.dataset.via !== mode; });
    if (LEAD_API) via(form, 'bot');
    let busy = false;
    Object.values(fields).forEach(f => f.addEventListener('input', () => { f.parentElement.classList.remove('is-bad'); f.removeAttribute('aria-invalid'); }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const name = fields.name.value.trim(), phone = fields.phone.value.trim(), region = fields.region.value;
      const source = (form.querySelector('input[name="source"]:checked') || {}).value || '';
      const msg = $('#fMsg').value.trim();
      const bad = [];
      if (name.length < 2) bad.push([fields.name, L.errName]);
      if (phone.replace(/\D/g, '').length < 9) bad.push([fields.phone, L.errPhone]);
      if (!region) bad.push([fields.region, L.errRegion]);
      Object.values(fields).forEach((f) => { f.parentElement.classList.remove('is-bad'); f.removeAttribute('aria-invalid'); });
      if (bad.length) {
        bad.forEach(([f]) => { f.parentElement.classList.add('is-bad'); f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', 'leadErr'); });
        err.textContent = L.errWrap(bad.map(b => b[1]).join(', '));
        err.hidden = false;
        bad[0][0].focus();
        return;
      }
      err.hidden = true;
      const text = [L.leadHello, `${L.fName}: ${name}`, `${L.fPhone}: ${phone}`, `${L.fRegion}: ${region}`, `${L.fSource}: ${source}`, msg ? `${L.fMsg}: ${msg}` : null]
        .filter(Boolean).join('\n');
      txt.textContent = text;
      const tg = 'https://t.me/ozodbekov?text=' + encodeURIComponent(text);
      $('#leadTg').href = tg;
      let sent = false;
      if (LEAD_API) {
        busy = true;
        send.disabled = true;
        send.setAttribute('aria-busy', 'true');
        $$('span', send).forEach((s) => { if (!s.hidden) { s.dataset.label = s.textContent; s.textContent = L.sending; } });
        const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
        try {
          // text/plain keeps it a "simple" request: no CORS preflight round trip on a slow phone
          const r = await fetch(LEAD_API, {
            method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, signal: stop.signal,
            body: JSON.stringify({ name, phone, region, source, msg, lang: LANG, page: location.href, website: form.elements.website.value }),
          });
          sent = r.ok && (await r.json()).ok === true;
        } catch (fail) { sent = false; }
        clearTimeout(timer);
        busy = false;
        send.disabled = false;
        send.removeAttribute('aria-busy');
        $$('span', send).forEach((s) => { if (s.dataset.label) { s.textContent = s.dataset.label; delete s.dataset.label; } });
      }
      if (!sent) window.open(tg, '_blank', 'noopener');   // no bot (or it failed): the visitor sends it in Telegram
      track(sent ? 'lead_bot' : 'lead');
      via(ok, sent ? 'bot' : 'tg');
      $('#leadCopy').hidden = sent;
      txt.hidden = sent;
      ok.hidden = false;
      const head = $('h3:not([hidden])', ok);
      head.setAttribute('tabindex', '-1');
      head.focus();
    });
    $('#leadCopy').addEventListener('click', () => copyText(txt.textContent).then(r => toast(r ? L.leadCopied : L.copyFail)));
    $('#leadBack').addEventListener('click', () => { ok.hidden = true; fields.name.focus(); });
  }

  // ------------------------------------------------------------------ nav, mobile menu, thumb CTA
  const nav = $('#nav'), dock = $('.dock'), heroEl = $('#hero'), contact = $('#contact');
  let menuOpen = false, pastHero = false, atContact = false;
  const onScroll = () => nav.classList.toggle('is-solid', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  // the phone CTA: shown after the hero, hidden at the form itself and under the open menu
  const syncDock = () => dock && dock.classList.toggle('is-on', pastHero && !atContact && !menuOpen);
  if (heroEl) io(([e]) => { pastHero = !e.isIntersecting; syncDock(); }).observe(heroEl);
  if (contact) io(([e]) => { atContact = e.isIntersecting; syncDock(); }, { rootMargin: '0px 0px -20% 0px' }).observe(contact);

  const navLinks = $$('.nav__links a');
  const linkObs = io((entries) => entries.forEach((e) => {
    const a = navLinks.find(l => l.getAttribute('href') === '#' + e.target.id);
    if (a) a.classList.toggle('is-active', e.isIntersecting);
  }), { rootMargin: '-50% 0px -50% 0px' });
  navLinks.forEach((a) => { const s = document.getElementById(a.getAttribute('href').slice(1)); if (s) linkObs.observe(s); });

  const burger = $('#burger'), menu = $('#mobileMenu');
  const setMenu = (open) => {
    menuOpen = open;
    menu.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    syncDock();
    if (open) $('a', menu).focus();
  };
  burger.addEventListener('click', () => setMenu(!menuOpen));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setMenu(false); burger.focus(); } });

  // ------------------------------------------------------------------ footer wordmark: exactly the width of the page
  const mark = $('.foot__mark');
  if (mark) {
    let lastW = 0;
    const fit = () => {
      if (innerWidth === lastW) return;   // a phone's address bar showing/hiding is not a resize
      lastW = innerWidth;
      mark.style.fontSize = '100px';
      const w = mark.firstElementChild.getBoundingClientRect().width, cs = getComputedStyle(mark);
      const avail = mark.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (w) mark.style.fontSize = (100 * avail / w).toFixed(2) + 'px';
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
    addEventListener('resize', fit, { passive: true });
  }

  // ------------------------------------------------------------------ language switch: same section on the other language
  const SWITCH_KEY = 'ges:lang-switch';
  $$('.lang a:not([aria-current])').forEach((a) => a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    let cur = null;
    $$('main section[id], footer section[id]').forEach((s) => { if (s.getBoundingClientRect().top <= innerHeight * 0.3) cur = s; });
    const r = cur && cur.getBoundingClientRect();
    try { sessionStorage.setItem(SWITCH_KEY, JSON.stringify({ id: cur ? cur.id : '', f: r ? clamp(-r.top / r.height, 0, 1) : 0, t: Date.now() })); } catch (err) { /* storage blocked: plain navigation */ }
  }));
  if (root.classList.contains('lang-switch')) {
    let note = null;
    try { note = JSON.parse(sessionStorage.getItem(SWITCH_KEY) || 'null'); sessionStorage.removeItem(SWITCH_KEY); } catch (err) { /* ignore */ }
    const sec = note && note.id && document.getElementById(note.id);
    if (sec) scrollTo(0, sec.getBoundingClientRect().top + scrollY + note.f * sec.offsetHeight);
    root.classList.add('switch-done');
  }
})();

// Offline copy: registered only on built pages (versioned main.js), never during local editing.
if ('serviceWorker' in navigator && document.querySelector('script[src*="main.js?v="]')) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(SITE_BASE + 'sw.js', { scope: SITE_BASE }).catch(() => {});
  });
}
