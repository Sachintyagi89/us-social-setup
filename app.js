/* US Social Setup: guided wizard.
   Plain JavaScript, no build step. Works from file:// and from GitHub Pages. */
(() => {
  'use strict';

  const KEY = 'us-social-setup:v1';
  const SITE = 'US Social Setup';
  const root = document.documentElement;
  root.classList.add('js');

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  const steps = $$('.step');
  const ids = steps.map((s) => (s.dataset.anchor || s.id).replace(/^step-/, ''));
  const total = steps.length;
  const views = {
    start: $('#view-start'),
    guide: $('#view-guide'),
    rules: $('#rules'),
    fix: $('#fix'),
  };
  const PHASES = ['Before you start', 'Phase 1 · Set up the iPhone', 'Phase 2 · Buy and set up the proxy', 'Phase 3 · Create the accounts', 'Phase 4 · Warm up and post'];
  const live = $('#live');

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // Route targets keep their ids in the HTML for no-JS anchors. With JS on, the
  // router shows them, so remove the ids to stop the browser's own anchor jump.
  steps.forEach((s) => { s.dataset.anchor = s.id; s.removeAttribute('id'); });
  views.rules.removeAttribute('id');
  views.fix.removeAttribute('id');

  /* ---------- Storage (never throws) ---------- */
  const store = {
    ok: true, // false when the browser blocks storage (for example, some private modes)
    read() {
      try { return JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) { store.ok = false; return null; }
    },
    write(value) {
      try { window.localStorage.setItem(KEY, JSON.stringify(value)); store.ok = true; } catch (e) { store.ok = false; /* storage blocked: keep going */ }
    },
    clear() {
      try { window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
  };

  // current = the step the user reached in order (used by Resume and the Guide link).
  // A step opened from a cross-link elsewhere is a "detour" and does not move it.
  const state = { done: [], current: null };
  (function loadState() {
    const raw = store.read();
    if (!raw || typeof raw !== 'object') return;
    if (Array.isArray(raw.done)) state.done = raw.done.filter((id) => ids.includes(id));
    if (ids.includes(raw.current)) state.current = raw.current;
  })();
  const save = () => store.write({ done: state.done, current: state.current });
  try { const t = KEY + ':test'; window.localStorage.setItem(t, '1'); window.localStorage.removeItem(t); } catch (e) { store.ok = false; }
  const NO_SAVE = "Progress can't be saved in this browser (private mode?). Bookmark your step.";
  function updateSaveNotes() {
    if (store.ok) return;
    $$('.save-note').forEach((n) => { n.textContent = NO_SAVE; });
  }
  const isDone = (id) => state.done.includes(id);
  function setDone(id, value) {
    const has = isDone(id);
    if (value && !has) state.done.push(id);
    if (!value && has) state.done = state.done.filter((x) => x !== id);
    save();
  }

  /* ---------- Announcements ---------- */
  let sayTimer = 0;
  function say(msg) {
    if (!live) return;
    live.textContent = '';
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { live.textContent = msg; }, 60);
  }

  /* ---------- One-time enhancements ---------- */
  // Step counters in each step header.
  steps.forEach((s, i) => {
    const c = $('.step__count', s);
    if (c) c.textContent = `Step ${i + 1} of ${total}`;
  });

  // Cross references get their step number.
  $$('a.xref').forEach((a) => {
    const id = (a.getAttribute('href') || '').replace(/^#step-/, '');
    const n = ids.indexOf(id);
    if (n > -1) a.insertBefore(document.createTextNode(`Step ${n + 1}: `), a.firstChild);
  });

  // External links: new tab, noopener, visible domain, screen-reader note.
  $$('a[href^="http"]').forEach((a) => {
    a.target = '_blank';
    a.rel = 'noopener';
    let host = '';
    try { host = new URL(a.href).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
    if (a.classList.contains('go')) {
      const label = document.createElement('span');
      label.className = 'go__label';
      while (a.firstChild) label.appendChild(a.firstChild);
      a.appendChild(label);
      if (host) {
        const dom = document.createElement('span');
        dom.className = 'go__dom';
        dom.textContent = host;
        a.appendChild(dom);
      }
      a.insertAdjacentHTML('beforeend', '<svg class="i" aria-hidden="true" focusable="false"><use href="#i-out"/></svg>');
    } else if (host) {
      const dom = document.createElement('span');
      dom.className = 'dom';
      dom.textContent = host;
      a.appendChild(dom);
    }
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = ' (opens in a new tab)';
    a.appendChild(sr);
  });

  // Copy buttons on every value chip.
  const COPY_ICON = '<svg class="i" aria-hidden="true" focusable="false"><use href="#i-copy"/></svg>';
  const DONE_ICON = '<svg class="i" aria-hidden="true" focusable="false"><use href="#i-check"/></svg>';
  $$('.val').forEach((chip) => {
    const code = $('code', chip);
    if (!code) return;
    const text = code.textContent.replace(/\s+/g, ' ').trim();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.setAttribute('aria-label', `Copy ${text}`);
    btn.innerHTML = `${COPY_ICON}<span class="copy__label">Copy</span>`;
    btn.addEventListener('click', () => copyValue(text, code, btn));
    chip.appendChild(btn);
  });

  function legacyCopy(text, btn) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    btn.focus({ preventScroll: true });
    return ok;
  }

  function selectNode(node) {
    try {
      const range = document.createRange();
      range.selectNodeContents(node);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* ignore */ }
  }

  function flash(btn, label, ok, text) {
    btn.classList.toggle('is-copied', ok);
    btn.innerHTML = `${ok ? DONE_ICON : COPY_ICON}<span class="copy__label">${label}</span>`;
    btn.setAttribute('aria-label', `${label} ${text}`);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      btn.classList.remove('is-copied');
      btn.innerHTML = `${COPY_ICON}<span class="copy__label">Copy</span>`;
      btn.setAttribute('aria-label', `Copy ${text}`);
    }, 2000);
  }

  function copyValue(text, code, btn) {
    const succeed = () => { flash(btn, 'Copied', true, text); say(`Copied: ${text}`); };
    const fallback = () => {
      if (legacyCopy(text, btn)) { succeed(); return; }
      selectNode(code);
      flash(btn, 'Selected', false, text);
      say(`Selected ${text}. Press Control C, or Command C on a Mac, to copy it.`);
    };
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(succeed, fallback);
        return;
      }
    } catch (e) { /* use fallback */ }
    fallback();
  }

  /* ---------- Elements used while rendering ---------- */
  const outline = $('#outline');
  const outlineToggle = $('#outline-toggle');
  const outlineCount = $('#outline-count');
  const outlinePanel = $('#outline-panel');
  const outlineLinks = $$('#outline a[data-step]');
  const routeStatus = $('#route-status');
  const routeDone = $('#route-done');
  const rbFill = $('#rb-fill');
  const rbDot = $('#rb-dot');
  const rbNodes = $$('.rb-node');
  const btnBack = $('#btn-back');
  const btnNext = $('#btn-next');
  const btnNextText = $('#btn-next-text');
  const btnUndo = $('#btn-undo');
  const guideNav = $('.topnav__link[data-nav="guide"]');
  const detourBox = $('#detour');
  const detourLink = $('#detour-link');
  const winBox = $('#phase-win');
  const winText = $('#phase-win-text');
  const SHORT_PHASES = ['Before you start', 'Phase 1', 'Phase 2', 'Phase 3', 'Phase 4'];
  const WINS = [
    'Before you start: done. Next, set up the iPhone.',
    'Phase 1 done: the iPhone is reset and has its own US Apple Account.',
    'Phase 2 done: your phone now looks like it is in Los Angeles.',
    'Phase 3 done: your new US accounts are ready to warm up.',
  ];
  const desktop = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : { matches: false };

  // Screen-reader "(done)" note in each outline link.
  outlineLinks.forEach((a) => {
    const sr = document.createElement('span');
    sr.className = 'sr o-done';
    a.appendChild(sr);
  });

  // "Mark as not done" inside each step header. Phones show this one,
  // because the fixed bottom bar has room only for Help, Back and Done.
  steps.forEach((s, j) => {
    const meta = $('.step__meta', s);
    if (!meta) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'step__undo';
    b.textContent = 'Mark as not done';
    b.addEventListener('click', () => undo(j));
    meta.appendChild(b);
  });

  let currentIndex = 0;
  let detour = false;      // the step on screen was opened from a cross-link
  let wantDetour = false;  // set by a cross-link click, read by the next render
  let pendingWin = -1;     // phase just finished with "Done, next step"

  function keepInOutline(a) {
    // On desktop the outline panel scrolls on its own. Keep the current step visible in it.
    if (!desktop.matches || !outlinePanel || !a) return;
    const top = a.offsetTop;
    const bottom = top + a.offsetHeight;
    const view = outlinePanel.clientHeight;
    if (top < outlinePanel.scrollTop + 8 || bottom > outlinePanel.scrollTop + view - 8) {
      outlinePanel.scrollTop = Math.max(0, top - view / 3);
    }
  }

  // The stroke uses vector-effect: non-scaling-stroke, so the browser measures dashes in
  // screen pixels. Measure the drawn part of the curve in screen pixels too.
  let fillTo = 0;
  function screenLength(upTo) {
    const svg = rbFill.ownerSVGElement;
    const sx = svg.clientWidth / 1000;
    const sy = svg.clientHeight / 96;
    let sum = 0;
    let prev = rbFill.getPointAtLength(0);
    const n = 64;
    for (let k = 1; k <= n; k += 1) {
      const p = rbFill.getPointAtLength((upTo * k) / n);
      sum += Math.hypot((p.x - prev.x) * sx, (p.y - prev.y) * sy);
      prev = p;
    }
    return sum;
  }
  function drawFill(userLen) {
    fillTo = userLen;
    const full = screenLength(rbFill.getTotalLength());
    if (!full) return;
    rbFill.style.strokeDasharray = `${screenLength(userLen).toFixed(1)} ${Math.ceil(full) + 20}`;
  }
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { try { if (!views.guide.hidden) drawFill(fillTo); } catch (e) { /* ignore */ } }, 120);
  });

  function updateGuide(i) {
    currentIndex = i;
    const id = ids[i];
    const step = steps[i];
    const phase = Number(step.dataset.phase || 0);

    steps.forEach((s, j) => s.classList.toggle('is-done', isDone(ids[j])));

    let currentLink = null;
    outlineLinks.forEach((a) => {
      const sid = a.dataset.step;
      const done = isDone(sid);
      a.classList.toggle('is-done', done);
      $('.o-done', a).textContent = done ? ' (done)' : '';
      if (sid === id) { a.setAttribute('aria-current', 'step'); currentLink = a; } else a.removeAttribute('aria-current');
    });
    keepInOutline(currentLink);

    const doneCount = state.done.length;
    if (outlineCount) outlineCount.textContent = SHORT_PHASES[phase] || '';
    if (routeStatus) routeStatus.innerHTML = `Step ${i + 1} of ${total}<span class="routebar__phase"> · ${PHASES[phase] || ''}</span>`;
    if (routeDone) routeDone.textContent = `${doneCount} of ${total} done`;

    // Route line: India -> proxy -> Los Angeles. The SVG stretches to fit the bar,
    // so the dot and the nodes are HTML, placed in percent of the 1000 x 96 viewBox.
    if (rbFill && typeof rbFill.getTotalLength === 'function') {
      try {
        const len = rbFill.getTotalLength();
        const frac = total > 1 ? i / (total - 1) : 0;
        drawFill(len * frac);
        const pt = rbFill.getPointAtLength(len * frac);
        rbDot.style.left = `${(pt.x / 10).toFixed(2)}%`;
        rbDot.style.top = `${(pt.y / 96 * 100).toFixed(2)}%`;
        rbNodes.forEach((n) => {
          const at = Number(n.dataset.node) / 2;
          n.classList.toggle('is-reached', frac >= at - 0.001);
        });
      } catch (e) { /* SVG not measurable: skip */ }
    }

    // Bottom navigation.
    const last = i === total - 1;
    btnBack.setAttribute('href', i === 0 ? '#' : `#step-${ids[i - 1]}`);
    btnBack.setAttribute('aria-label', i === 0 ? 'Back to the start page' : `Back to step ${i}`);
    const back = ids.indexOf(state.current);
    if (detour && back > -1) btnNextText.textContent = `Back to step ${back + 1}`;
    else if (last) btnNextText.textContent = 'Done, see the daily rules';
    else if (isDone(id)) btnNextText.textContent = 'Next step';
    else btnNextText.textContent = step.dataset.next || 'Done, next step';
    btnUndo.hidden = !isDone(id);

    if (detourBox) {
      detourBox.hidden = !(detour && back > -1);
      if (detour && back > -1) {
        detourLink.setAttribute('href', `#step-${state.current}`);
        detourLink.textContent = `Back to step ${back + 1}: ${$('h2', steps[back]).textContent}`;
      }
    }

    if (guideNav) guideNav.setAttribute('href', `#step-${state.current || id}`);
  }

  function undo(j) {
    setDone(ids[j], false);
    updateGuide(currentIndex);
    btnNext.focus({ preventScroll: true });
    say('Step marked as not done.');
  }

  function updateStart() {
    const resume = $('#resume');
    const cta = $('#start-cta');
    const hasProgress = state.current && (state.done.length > 0 || state.current !== ids[0]);
    resume.hidden = !hasProgress;
    cta.hidden = !!hasProgress;
    if (hasProgress) {
      const n = ids.indexOf(state.current);
      const title = $('h2', steps[n]).textContent;
      $('#resume-link').setAttribute('href', `#step-${state.current}`);
      $('#resume-text').textContent = `Step ${n + 1}: ${title}`;
      $('#resume-meta').textContent = `${state.done.length} of ${total} steps done. ${store.ok ? 'Your progress is saved in this browser.' : NO_SAVE}`;
    }
    if (guideNav) guideNav.setAttribute('href', `#step-${state.current || ids[0]}`);
  }

  function updateRules() {
    const all = state.done.length >= total;
    $('#complete').hidden = !all;
    const partial = $('#partial');
    const open = ids.find((x) => !isDone(x));
    // Shown after "Done, see the daily rules" when some steps are still open.
    partial.hidden = all || !isDone(ids[total - 1]) || !open;
    if (!partial.hidden) {
      const left = total - state.done.length;
      $('#partial-t').textContent = `You skipped ${left} ${left === 1 ? 'step' : 'steps'}.`;
      const link = $('#partial-link');
      link.setAttribute('href', `#step-${open}`);
      link.textContent = `Go to step ${ids.indexOf(open) + 1}: ${$('h2', steps[ids.indexOf(open)]).textContent}`;
    }
  }

  /* ---------- Routing ---------- */
  function parse(hash) {
    let h = (hash || '').replace(/^#/, '');
    try { h = decodeURIComponent(h); } catch (e) { /* keep raw */ }
    if (!h || h === 'start') return { view: 'start' };
    if (h === 'rules') return { view: 'rules' };
    if (h === 'fix') return { view: 'fix' };
    if (h.indexOf('step-') === 0) {
      const id = h.slice(5);
      if (ids.includes(id)) return { view: 'guide', id };
    }
    if (h.indexOf('fix-') === 0 && document.getElementById(h)) return { view: 'fix', anchor: h };
    return { view: 'start' };
  }

  let lastRoute = null;

  function render(route, opts) {
    const focus = !!(opts && opts.focus);
    const view = route.view;

    Object.keys(views).forEach((k) => { views[k].hidden = k !== view; });
    document.body.dataset.view = view;
    $$('.topnav__link').forEach((a) => {
      if (a.dataset.nav === view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    let heading = null;
    let title = SITE;
    let msg = '';

    if (view === 'guide') {
      const i = ids.indexOf(route.id);
      steps.forEach((s, j) => {
        s.classList.toggle('is-current', j === i);
        s.classList.toggle('is-entering', j === i && focus);
      });
      detour = wantDetour && !!state.current && state.current !== route.id;
      if (!detour) { state.current = route.id; save(); }
      updateGuide(i);

      const win = pendingWin;
      pendingWin = -1;
      if (winBox) {
        winBox.hidden = win < 0 || !WINS[win];
        if (!winBox.hidden) winText.textContent = WINS[win];
      }

      heading = $('h2', steps[i]);
      title = `Step ${i + 1} of ${total}: ${heading.textContent}`;
      // Focus moves to the heading, which reads the title. Say only the position.
      msg = `Step ${i + 1} of ${total}.${isDone(route.id) ? ' Done.' : ''}${win >= 0 && WINS[win] ? ` ${WINS[win]}` : ''}`;
    } else if (view === 'rules') {
      updateRules();
      heading = $('#rules-title');
      title = 'Daily rules';
      msg = 'Daily rules';
    } else if (view === 'fix') {
      heading = $('#fix-title');
      title = 'Fix a problem';
      msg = 'Fix a problem';
    } else {
      updateStart();
      heading = $('#start-title');
      title = 'A step-by-step iPhone guide';
      msg = 'Start page';
    }
    wantDetour = false;

    document.title = `${title} · ${SITE}`;

    const anchor = route.anchor ? document.getElementById(route.anchor) : null;
    if (anchor) {
      anchor.scrollIntoView({ block: 'start' });
      const h = $('h3', anchor);
      if (h) { heading = h; msg = h.textContent; }
    } else window.scrollTo(0, 0);

    if (focus && heading) {
      heading.focus({ preventScroll: true });
      say(msg);
    }
    lastRoute = route;
  }

  function go(hash) {
    if (location.hash === hash || (hash === '#' && !location.hash)) render(parse(hash), { focus: true });
    else location.hash = hash;
  }

  window.addEventListener('hashchange', () => {
    if (location.hash === '#main') return; // skip link only
    render(parse(location.hash), { focus: true });
  });

  // A cross-link to a step is a detour: show "Back to step N" and keep the resume point.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a.xref[href^="#step-"]');
    if (a) wantDetour = true;
  });

  /* ---------- Controls ---------- */
  btnNext.addEventListener('click', () => {
    // On a detour, this button only returns to the step the user reached in order.
    if (detour && ids.includes(state.current)) { go(`#step-${state.current}`); return; }
    const id = ids[currentIndex];
    setDone(id, true);
    if (currentIndex >= total - 1) { go('#rules'); return; }
    const here = Number(steps[currentIndex].dataset.phase || 0);
    const next = Number(steps[currentIndex + 1].dataset.phase || 0);
    if (next !== here) pendingWin = here;
    go(`#step-${ids[currentIndex + 1]}`);
  });

  btnUndo.addEventListener('click', () => undo(currentIndex));

  // Mobile outline drawer.
  if (outlineToggle) {
    outlineToggle.addEventListener('click', () => {
      const open = !outline.classList.contains('is-open');
      outline.classList.toggle('is-open', open);
      outlineToggle.setAttribute('aria-expanded', String(open));
    });
    outline.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && outline.classList.contains('is-open')) {
        outline.classList.remove('is-open');
        outlineToggle.setAttribute('aria-expanded', 'false');
        outlineToggle.focus();
      }
    });
    outlineLinks.forEach((a) => a.addEventListener('click', () => {
      outline.classList.remove('is-open');
      outlineToggle.setAttribute('aria-expanded', 'false');
    }));
  }

  // Reset progress with an in-page confirm. Two places: the outline and the start page.
  function resetAll(msg) {
    state.done = [];
    state.current = null;
    store.clear();
    ['reset', 'restart'].forEach((k) => {
      $(`#${k}-confirm`).hidden = true;
      $(`#${k}-open`).setAttribute('aria-expanded', 'false');
    });
    outline.classList.remove('is-open');
    if (outlineToggle) outlineToggle.setAttribute('aria-expanded', 'false');
    go('#');
    say(msg);
  }
  ['reset', 'restart'].forEach((k) => {
    const open = $(`#${k}-open`);
    const box = $(`#${k}-confirm`);
    if (!open || !box) return;
    open.addEventListener('click', () => {
      box.hidden = false;
      open.setAttribute('aria-expanded', 'true');
      $(`#${k}-q`).focus();
    });
    $(`#${k}-no`).addEventListener('click', () => {
      box.hidden = true;
      open.setAttribute('aria-expanded', 'false');
      open.focus();
    });
    $(`#${k}-yes`).addEventListener('click', () => resetAll('Progress reset. You are on the start page.'));
  });

  // The proxy comparison is open on wider screens and folded on phones.
  const compare = $('#compare');
  if (compare && window.matchMedia && window.matchMedia('(min-width: 720px)').matches) compare.open = true;

  // The clock at the Los Angeles pin shows the time there.
  function setClock() {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      const get = (t) => Number((parts.find((p) => p.type === t) || {}).value || 0);
      const h = get('hour') % 12;
      const m = get('minute');
      const hand = (sel, deg) => { const el = $(sel); if (el) el.setAttribute('transform', `rotate(${deg})`); };
      hand('#la-hour', h * 30 + m * 0.5);
      hand('#la-min', m * 6);
    } catch (e) { /* no Intl time zones: keep the default hands */ }
  }
  setClock();
  setInterval(setClock, 60000);

  // Print the daily rules.
  $('#btn-print').addEventListener('click', () => window.print());

  // Skip link: move focus without changing the route.
  const skip = $('.skip');
  if (skip) {
    skip.addEventListener('click', (e) => {
      e.preventDefault();
      const view = lastRoute ? lastRoute.view : 'start';
      const target = view === 'guide' ? $('h2', steps[currentIndex])
        : view === 'rules' ? $('#rules-title')
          : view === 'fix' ? $('#fix-title') : $('#start-title');
      (target || $('#main')).focus();
    });
  }

  // Brand link: go to the start page even if the hash is already empty.
  const brand = $('.brand__link');
  if (brand) brand.addEventListener('click', (e) => { e.preventDefault(); go('#'); });

  /* ---------- First paint ---------- */
  updateSaveNotes();
  const first = parse(location.hash);
  render(first, { focus: first.view !== 'start' });
  window.addEventListener('load', () => {
    if (!first.anchor) window.scrollTo(0, 0);
  });
})();
