/* Matteverktyget: räknare, grafer och tabeller, formelkort och perfekta tal. Själva räkningen görs av mathcore.js (window.MathCore)
 * och perfekta.js (window.Perfekta).
 * Inget skickas till servern. Texter från användaren sätts alltid med textContent. */
(function () {
  'use strict';
  const M = window.MathCore;
  const app = document.getElementById('mt-app');
  if (!M || !app) return;

  // ------------------------------------------------------------------ hjälpmedel

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, kids) {
    const node = tag.startsWith('svg:') ? document.createElementNS(SVG_NS, tag.slice(4)) : document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach((c) => { if (c) node.append(c); });
    return node;
  }

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem('mt.' + key); return v === null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('mt.' + key, value); } catch (e) { /* utan lagring fungerar allt ändå */ } },
  };

  // Avrundning som gäller räknare, tabell och formelsvar
  let dec = store.get('dec', 'auto');
  if (!/^(auto|[0-4])$/.test(dec)) dec = 'auto';
  const decimals = () => (dec === 'auto' ? null : parseInt(dec, 10));
  const fmt = (x) => M.fmt(x, decimals());
  const onDecChange = [];
  $$('[data-dec]').forEach((sel) => {
    sel.value = dec;
    sel.addEventListener('change', () => {
      dec = sel.value;
      store.set('dec', dec);
      $$('[data-dec]').forEach((s) => { s.value = dec; });
      onDecChange.forEach((cb) => cb());
    });
  });

  function segment(buttons, attr, value, onPick) {
    const set = (v) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === v)));
    buttons.forEach((b) => b.addEventListener('click', () => { set(b.dataset[attr]); onPick(b.dataset[attr]); }));
    set(value);
  }

  // ------------------------------------------------------------------ räknare

  const calc = (() => {
    const form = $('#calc-form'), input = $('#calc-input'), previewBox = $('#calc-preview'), errorBox = $('#calc-error');
    const histBox = $('#calc-history'), varsBox = $('#calc-vars'), emptyNote = $('#calc-empty');
    let angle = store.get('calcAngle', 'deg') === 'rad' ? 'rad' : 'deg';
    const env = M.createEnv(angle);
    const history = [];                       // { expr, kind, value, name, text }
    const typed = [];                         // allt som skickats in, för pil upp/ner
    let recall = -1;

    segment($$('[data-calc-angle]'), 'calcAngle', angle, (v) => { angle = v; env.angle = v; store.set('calcAngle', v); preview(); });

    function showError(msg) { errorBox.textContent = msg || ''; errorBox.hidden = !msg; }

    function insert(text) {
      const a = input.selectionStart === null ? input.value.length : input.selectionStart;
      const b = input.selectionEnd === null ? a : input.selectionEnd;
      input.setRangeText(text, a, b, 'end');
      input.focus();
      showError('');
      preview();
    }

    function preview() {
      previewBox.textContent = '';
      const text = input.value.trim();
      if (!text || text.includes('=')) return;
      try {
        const v = M.evaluate(text, { strict: true, angle: env.angle, vars: env.vars, funcs: env.funcs, ans: () => env.ans });
        previewBox.append('= ', el('strong', { text: fmt(v) }));
      } catch (err) { /* medan man skriver är det normalt att uttrycket inte är klart */ }
    }

    function renderVars() {
      varsBox.textContent = '';
      const chips = [];
      Object.keys(env.vars).sort().forEach((name) => {
        chips.push(el('span', { class: 'mt-var' }, [
          el('span', { text: name + ' = ' + M.fmt(env.vars[name]) }),
          el('button', { type: 'button', 'aria-label': 'Ta bort ' + name, title: 'Ta bort ' + name, text: '×', onclick: () => { delete env.vars[name]; renderVars(); preview(); } }),
        ]));
      });
      Object.keys(env.funcs).sort().forEach((name) => {
        const d = env.funcs[name];
        chips.push(el('span', { class: 'mt-var' }, [
          el('span', { text: name + '(' + d.params.join('; ') + ') = ' + d.src }),
          el('button', { type: 'button', 'aria-label': 'Ta bort ' + name, title: 'Ta bort ' + name, text: '×', onclick: () => { delete env.funcs[name]; renderVars(); preview(); } }),
        ]));
      });
      varsBox.hidden = !chips.length;
      chips.forEach((c) => varsBox.append(c));
      if (chips.length) varsBox.append(el('button', { type: 'button', class: 'ghost small', text: 'Rensa allt', onclick: () => {
        env.vars = {}; env.funcs = {}; env.ans = null; history.length = 0; renderVars(); render(); preview();
      } }));
    }

    function render() {
      histBox.textContent = '';
      history.forEach((h) => {
        const right = h.kind === 'value'
          ? el('button', { type: 'button', class: 'mt-res', title: 'Använd svaret i nästa uträkning', text: '= ' + fmt(h.value), onclick: () => insert(M.fmt(h.value)) })
          : el('span', { class: 'mt-res mt-note', text: h.kind === 'set' ? h.name + ' = ' + fmt(h.value) : 'funktionen ' + h.name + ' är sparad' });
        histBox.append(el('li', {}, [
          el('button', { type: 'button', class: 'mt-expr', title: 'Hämta uttrycket igen', text: h.expr, onclick: () => { input.value = h.expr; input.focus(); showError(''); preview(); } }),
          right,
        ]));
      });
      emptyNote.hidden = history.length > 0;
    }

    function submit() {
      const text = input.value.trim();
      if (!text) return;
      try {
        const r = M.run(env, text);
        history.unshift({ expr: text, kind: r.kind, value: r.value, name: r.name });
        if (history.length > 60) history.pop();
        if (typed[typed.length - 1] !== text) typed.push(text);
        recall = -1;
        input.value = '';
        showError('');
        previewBox.textContent = '';
        renderVars();
        render();
      } catch (err) {
        if (!(err instanceof M.MathError)) { console.error(err); showError('Det gick inte att räkna ut det där.'); return; }
        showError(err.message);
      }
    }

    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    input.addEventListener('input', () => { showError(''); recall = -1; preview(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && typed.length) {
        e.preventDefault();
        recall = recall < 0 ? typed.length - 1 : Math.max(0, recall - 1);
        input.value = typed[recall];
      } else if (e.key === 'ArrowDown' && recall >= 0) {
        e.preventDefault();
        recall = recall + 1;
        input.value = recall >= typed.length ? '' : typed[recall];
        if (recall >= typed.length) recall = -1;
      } else if (e.key === 'Escape') { input.value = ''; showError(''); preview(); }
    });
    $$('[data-ins]').forEach((b) => b.addEventListener('click', () => insert(b.dataset.ins)));
    $('#calc-back').addEventListener('click', () => {
      const a = input.selectionStart === null ? input.value.length : input.selectionStart;
      const b = input.selectionEnd === null ? a : input.selectionEnd;
      if (a !== b) input.setRangeText('', a, b, 'end');
      else if (a > 0) input.setRangeText('', a - 1, a, 'end');
      input.focus(); showError(''); preview();
    });
    $$('[data-try]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.try; input.focus(); showError(''); preview(); }));
    onDecChange.push(() => { render(); preview(); });
    render();
    return { focus: () => input.focus() };
  })();

  // ------------------------------------------------------------------ grafer och tabeller

  const graph = (() => {
    const canvas = $('#graph'), ctx = canvas.getContext('2d');
    const listBox = $('#fn-list'), sliderBox = $('#fn-sliders'), traceBox = $('#graph-trace');
    const viewInputs = {};
    $$('[data-view]').forEach((i) => { viewInputs[i.dataset.view] = i; });
    const viewError = $('#view-error');
    const COLORS = ['#e03131', '#1c7ed6', '#2f9e44', '#ae3ec9', '#f08c00', '#0b7285'];
    const MAX_FNS = 6;
    let angle = store.get('graphAngle', 'rad') === 'deg' ? 'deg' : 'rad';
    const fns = [];
    const params = {};
    let nextId = 1;
    let view = { xmin: -10, xmax: 10, ymin: -6.25, ymax: 6.25 };
    let size = { w: 0, h: 0 };
    let trace = null;                               // x-värdet som avläses, eller null
    let frame = 0;
    const listeners = [];

    // ---- funktionerna
    function compileFn(fn) {
      fn.fn = null; fn.error = ''; fn.free = [];
      const src = fn.text.replace(/^\s*(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
      if (!src.trim()) return;
      try {
        const c = M.compile(src, { strict: false, angle });
        fn.fn = c.fn;
        fn.free = c.vars.filter((v) => v !== 'x');
      } catch (err) {
        fn.error = err instanceof M.MathError ? err.message : 'Det gick inte att tolka uttrycket.';
      }
    }
    const active = () => fns.filter((f) => f.on && f.fn);

    function evalAt(fn, x) {
      const vars = Object.assign({}, params);
      vars.x = x;
      try { return fn.fn(vars); } catch (err) { return NaN; }
    }

    function changed() { listeners.forEach((cb) => cb()); }

    function freeColor() { return COLORS.find((c) => !fns.some((f) => f.color === c)) || COLORS[fns.length % COLORS.length]; }

    function addFn(text) {
      if (fns.length >= MAX_FNS) return null;
      const fn = { id: nextId++, text: text || '', color: freeColor(), on: true, fn: null, error: '', free: [] };
      compileFn(fn);
      fns.push(fn);
      renderList(); renderSliders(); changed(); schedule();
      return fn;
    }

    function setFunctions(texts) {
      fns.length = 0;
      texts.forEach((t) => addFn(t));
      resetView();
    }

    function removeFn(fn) {
      fns.splice(fns.indexOf(fn), 1);
      if (!fns.length) addFn('');
      renderList(); renderSliders(); changed(); schedule();
    }

    function renderList() {
      listBox.textContent = '';
      fns.forEach((fn, i) => {
        const err = el('div', { class: 'mt-err', hidden: !fn.error, text: fn.error });
        fn.errBox = err;
        const field = el('input', { type: 'text', value: fn.text, placeholder: 'till exempel 3x eller sin(x)', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
          'aria-label': 'Funktion ' + (i + 1) });
        field.addEventListener('input', () => {
          fn.text = field.value;
          compileFn(fn);
          err.textContent = fn.error; err.hidden = !fn.error;
          renderSliders(); changed(); schedule();
        });
        const sw = el('button', { type: 'button', class: 'mt-swatch', style: 'color:' + fn.color + ';border-color:' + fn.color, 'aria-pressed': String(fn.on),
          title: fn.on ? 'Dölj grafen' : 'Visa grafen', 'aria-label': 'Visa eller dölj funktion ' + (i + 1) });
        sw.addEventListener('click', () => { fn.on = !fn.on; sw.setAttribute('aria-pressed', String(fn.on)); sw.title = fn.on ? 'Dölj grafen' : 'Visa grafen'; changed(); schedule(); });
        const rm = el('button', { type: 'button', class: 'mt-rm', 'aria-label': 'Ta bort funktion ' + (i + 1), title: 'Ta bort', text: '×', onclick: () => removeFn(fn) });
        listBox.append(el('div', { class: 'mt-fn' }, [sw, el('span', { class: 'mt-y', text: 'y =' }), field, rm, err]));
      });
      $('#fn-add').disabled = fns.length >= MAX_FNS;
    }

    function renderSliders() {
      const names = [];
      fns.forEach((f) => f.free.forEach((n) => { if (!names.includes(n)) names.push(n); }));
      const key = names.join(',');
      if (sliderBox.dataset.key === key) return;
      sliderBox.dataset.key = key;
      sliderBox.textContent = '';
      names.forEach((n) => {
        if (params[n] === undefined) params[n] = 1;
        const out = el('output', { text: M.fmt(params[n]) });
        const range = el('input', { type: 'range', min: '-10', max: '10', step: '0.1', value: String(params[n]), 'aria-label': 'Värde på ' + n });
        range.addEventListener('input', () => { params[n] = parseFloat(range.value); out.textContent = M.fmt(params[n]); changed(); schedule(); });
        sliderBox.append(el('div', { class: 'mt-slider' }, [el('b', { text: n }), el('span', { text: '=' }), range, out]));
      });
    }

    // ---- vyn (fönstret)
    function sizeNow() {
      const r = canvas.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    }
    function resetView() {
      const s = size.w ? size : sizeNow();
      const half = 10, ratio = s.w ? s.h / s.w : 0.625;
      view = { xmin: -half, xmax: half, ymin: -half * ratio, ymax: half * ratio };
      syncView(); schedule();
    }
    function squareView() {
      const s = size.w ? size : sizeNow();
      if (!s.w) return;
      const cy = (view.ymin + view.ymax) / 2, span = (view.xmax - view.xmin) * s.h / s.w;
      view.ymin = cy - span / 2; view.ymax = cy + span / 2;
      syncView(); schedule();
    }
    function zoomAt(px, py, factor) {
      const x = view.xmin + px / size.w * (view.xmax - view.xmin), y = view.ymax - py / size.h * (view.ymax - view.ymin);
      const xs = (view.xmax - view.xmin) * factor, ys = (view.ymax - view.ymin) * factor;
      if (xs < 1e-6 || ys < 1e-6 || xs > 1e8 || ys > 1e8) return;
      view = { xmin: x - (x - view.xmin) * factor, xmax: x + (view.xmax - x) * factor, ymin: y - (y - view.ymin) * factor, ymax: y + (view.ymax - y) * factor };
      syncView(); schedule();
    }
    function syncView() {
      Object.keys(viewInputs).forEach((k) => {
        if (document.activeElement === viewInputs[k]) return;
        viewInputs[k].value = M.fmt(Number(view[k].toPrecision(4)));
        viewInputs[k].classList.remove('bad');
      });
      viewError.hidden = true;
    }
    function readView() {
      const next = {};
      let msg = '';
      Object.keys(viewInputs).forEach((k) => {
        viewInputs[k].classList.remove('bad');
        try { next[k] = M.evaluate(viewInputs[k].value, { angle: 'deg' }); }
        catch (err) { viewInputs[k].classList.add('bad'); msg = msg || (k + ': ' + (err.message || 'ogiltigt värde')); }
      });
      if (!msg && !(next.xmin < next.xmax)) { msg = 'x från måste vara mindre än x till.'; viewInputs.xmin.classList.add('bad'); viewInputs.xmax.classList.add('bad'); }
      if (!msg && !(next.ymin < next.ymax)) { msg = 'y från måste vara mindre än y till.'; viewInputs.ymin.classList.add('bad'); viewInputs.ymax.classList.add('bad'); }
      if (!msg && (next.xmax - next.xmin < 1e-6 || next.ymax - next.ymin < 1e-6 || next.xmax - next.xmin > 1e8 || next.ymax - next.ymin > 1e8)) msg = 'Fönstret är för litet eller för stort.';
      viewError.textContent = msg; viewError.hidden = !msg;
      if (!msg) { view = next; schedule(); }
    }
    $$('[data-view]').forEach((i) => {
      i.addEventListener('input', readView);
      i.addEventListener('blur', () => { if (viewError.hidden) syncView(); });
    });

    // ---- ritning
    function niceStep(span, count) {
      const raw = span / Math.max(2, count), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
      return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
    }
    const css = (name, fallback) => (getComputedStyle(canvas).getPropertyValue(name).trim() || fallback);

    function schedule() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); }

    function draw() {
      const s = sizeNow();
      if (!s.w || !s.h) return;
      const dpr = window.devicePixelRatio || 1;
      if (s.w !== size.w || s.h !== size.h) {
        if (size.w) {                                         // behåll förhållandet mellan x- och y-skalan när fönstret ändrar storlek
          const ratio = ((view.ymax - view.ymin) / size.h) / ((view.xmax - view.xmin) / size.w), cy = (view.ymin + view.ymax) / 2;
          const span = ratio * (view.xmax - view.xmin) * s.h / s.w;
          view.ymin = cy - span / 2; view.ymax = cy + span / 2;
        } else {
          const half = (view.xmax - view.xmin) / 2, cy = (view.ymin + view.ymax) / 2, span = half * 2 * s.h / s.w;
          view.ymin = cy - span / 2; view.ymax = cy + span / 2;
        }
        size = s;
        syncView();
      }
      canvas.width = Math.round(s.w * dpr); canvas.height = Math.round(s.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = s.w, H = s.h;
      const colLine = css('--line', '#dfe5df'), colAxis = css('--muted', '#66736b'), colText = css('--muted', '#66736b'), colBg = css('--card', '#fff');
      ctx.fillStyle = colBg; ctx.fillRect(0, 0, W, H);
      const kx = W / (view.xmax - view.xmin), ky = H / (view.ymax - view.ymin);
      const sx = (x) => (x - view.xmin) * kx, sy = (y) => H - (y - view.ymin) * ky;

      // rutnät och axlar
      const stepX = niceStep(view.xmax - view.xmin, W / 90), stepY = niceStep(view.ymax - view.ymin, H / 70);
      ctx.lineWidth = 1; ctx.strokeStyle = colLine; ctx.beginPath();
      for (let i = Math.ceil(view.xmin / stepX); i * stepX <= view.xmax; i++) { const x = Math.round(sx(i * stepX)) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let i = Math.ceil(view.ymin / stepY); i * stepY <= view.ymax; i++) { const y = Math.round(sy(i * stepY)) + 0.5; ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      const ax = sx(0), ay = sy(0);
      ctx.strokeStyle = colAxis; ctx.lineWidth = 1.6; ctx.beginPath();
      if (ay >= 0 && ay <= H) { ctx.moveTo(0, ay); ctx.lineTo(W, ay); }
      if (ax >= 0 && ax <= W) { ctx.moveTo(ax, 0); ctx.lineTo(ax, H); }
      ctx.stroke();
      ctx.fillStyle = colText; ctx.font = '12px system-ui, sans-serif';
      const labelY = Math.min(Math.max(ay + 15, 14), H - 5), labelX = Math.min(Math.max(ax - 6, 28), W - 4);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      for (let i = Math.ceil(view.xmin / stepX); i * stepX <= view.xmax; i++) {
        if (i === 0) continue;
        const x = sx(i * stepX);
        if (x > 14 && x < W - 14) ctx.fillText(M.fmt(Number((i * stepX).toPrecision(12))), x, labelY);
      }
      ctx.textAlign = 'right';
      for (let i = Math.ceil(view.ymin / stepY); i * stepY <= view.ymax; i++) {
        if (i === 0) continue;
        const y = sy(i * stepY);
        if (y > 10 && y < H - 6) ctx.fillText(M.fmt(Number((i * stepY).toPrecision(12))), labelX, y + 4);
      }
      if (ax > 0 && ax < W && ay > 0 && ay < H) { ctx.textAlign = 'right'; ctx.fillText('0', ax - 5, ay + 15); }

      // kurvorna
      ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const vars = Object.assign({}, params), dx = 1 / kx, step = 0.5;
      active().forEach((fn) => {
        ctx.strokeStyle = fn.color; ctx.beginPath();
        let pen = false, prev = 0;
        for (let px = 0; px <= W + 0.01; px += step) {
          vars.x = view.xmin + px * dx;
          let y;
          try { y = fn.fn(vars); } catch (err) { y = NaN; }
          const py = sy(y);
          if (!Number.isFinite(py) || Math.abs(py) > 1e6) { pen = false; continue; }
          if (pen && Math.abs(py - prev) > 2 * H) pen = false;        // lodräta språng (asymptoter) ritas inte
          if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
          prev = py;
        }
        ctx.stroke();
      });

      // avläsning
      if (trace !== null) {
        const tx = sx(trace);
        ctx.strokeStyle = colAxis; ctx.lineWidth = 1; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx, H); ctx.stroke(); ctx.setLineDash([]);
        active().forEach((fn) => {
          const y = evalAt(fn, trace), py = sy(y);
          if (!Number.isFinite(py)) return;
          ctx.fillStyle = fn.color; ctx.strokeStyle = colBg; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(tx, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }
    }

    function showTrace(x) {
      trace = x;
      traceBox.textContent = '';
      if (x === null) { traceBox.textContent = 'Peka eller tryck på grafen för att läsa av värden. Dra för att flytta, scrolla eller nyp för att zooma.'; schedule(); return; }
      const show = (v) => (dec === 'auto' ? M.fmt(Number(v.toPrecision(5))) : fmt(v));
      traceBox.append(el('span', { class: 'mt-tr', text: 'x = ' + show(x) }));
      active().forEach((fn) => {
        const y = evalAt(fn, x);
        traceBox.append(el('span', { class: 'mt-tr' }, [el('span', { class: 'mt-dot', style: 'background:' + fn.color }), 'y = ' + (Number.isFinite(y) ? show(y) : 'finns inte')]));
      });
      schedule();
    }

    // ---- mus och beröring
    const pointers = new Map();
    let pan = null, pinch = null;
    const local = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const xAt = (px) => view.xmin + px / size.w * (view.xmax - view.xmin);

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, local(e));
      if (pointers.size === 1) pan = { start: local(e), view: Object.assign({}, view), moved: false };
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view: Object.assign({}, view) };
        pan = null;
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = local(e);
      if (!pointers.has(e.pointerId)) { if (e.pointerType === 'mouse') showTrace(xAt(p.x)); return; }
      pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const v = pinch.view, factor = pinch.dist / dist;
        const cx = v.xmin + pinch.mid.x / size.w * (v.xmax - v.xmin), cy = v.ymax - pinch.mid.y / size.h * (v.ymax - v.ymin);
        const xs = (v.xmax - v.xmin) * factor, ys = (v.ymax - v.ymin) * factor;
        if (xs < 1e-6 || ys < 1e-6 || xs > 1e8 || ys > 1e8) return;
        const shiftX = (mid.x - pinch.mid.x) / size.w * xs, shiftY = (mid.y - pinch.mid.y) / size.h * ys;
        view = { xmin: cx - (cx - v.xmin) * factor - shiftX, xmax: cx + (v.xmax - cx) * factor - shiftX,
          ymin: cy - (cy - v.ymin) * factor + shiftY, ymax: cy + (v.ymax - cy) * factor + shiftY };
        syncView(); schedule();
      } else if (pan) {
        const dxp = p.x - pan.start.x, dyp = p.y - pan.start.y;
        if (!pan.moved && Math.hypot(dxp, dyp) < 4) return;
        pan.moved = true;
        const xs = pan.view.xmax - pan.view.xmin, ys = pan.view.ymax - pan.view.ymin;
        view = { xmin: pan.view.xmin - dxp / size.w * xs, xmax: pan.view.xmax - dxp / size.w * xs,
          ymin: pan.view.ymin + dyp / size.h * ys, ymax: pan.view.ymax + dyp / size.h * ys };
        syncView(); schedule();
      }
    });
    const release = (e) => {
      const wasTap = pointers.size === 1 && pan && !pan.moved;
      const p = local(e);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) { if (wasTap) showTrace(xAt(p.x)); pan = null; }
      else if (pointers.size === 1) { const rest = Array.from(pointers.values())[0]; pan = { start: rest, view: Object.assign({}, view), moved: true }; }
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pointers.size) showTrace(null); });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(p.x, p.y, Math.exp(Math.max(-200, Math.min(200, e.deltaY)) * 0.0015));
    }, { passive: false });

    $('#zoom-in').addEventListener('click', () => zoomAt(size.w / 2, size.h / 2, 0.8));
    $('#zoom-out').addEventListener('click', () => zoomAt(size.w / 2, size.h / 2, 1.25));
    $('#view-reset').addEventListener('click', () => { resetView(); showTrace(null); });
    $('#view-square').addEventListener('click', squareView);
    $('#fn-add').addEventListener('click', () => { const f = addFn(''); if (f) { const inputs = $$('.mt-fn input', listBox); inputs[inputs.length - 1].focus(); } });

    $$('[data-fn]').forEach((b) => b.addEventListener('click', () => {
      const text = b.dataset.fn;
      let fn = fns.find((f) => !f.text.trim());
      if (fn) { fn.text = text; compileFn(fn); renderList(); renderSliders(); changed(); schedule(); }
      else if (fns.length < MAX_FNS) addFn(text);
      else { fns[fns.length - 1].text = text; compileFn(fns[fns.length - 1]); renderList(); renderSliders(); changed(); schedule(); }
    }));

    segment($$('[data-graph-angle]'), 'graphAngle', angle, (v) => {
      angle = v; store.set('graphAngle', v);
      fns.forEach(compileFn);
      $$('.mt-err', listBox).forEach((box, i) => { box.textContent = fns[i].error; box.hidden = !fns[i].error; });
      changed(); schedule();
    });

    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => schedule()).observe(canvas);
    window.addEventListener('resize', schedule);
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', schedule);
    }

    addFn('3x');
    addFn('sin(x)');
    syncView();
    return { schedule, setFunctions, active, evalAt, onChange: (cb) => listeners.push(cb), fns, getAngle: () => angle };
  })();

  const table = (() => {
    const wrap = $('#table-wrap'), errBox = $('#table-error');
    const inputs = {};
    $$('[data-table]').forEach((i) => { inputs[i.dataset.table] = i; });
    inputs.from.value = '-5'; inputs.to.value = '5'; inputs.step.value = '1';
    const MAX_ROWS = 400;

    function render() {
      wrap.textContent = '';
      let from, to, step, msg = '';
      Object.values(inputs).forEach((i) => i.classList.remove('bad'));
      try { from = M.evaluate(inputs.from.value, {}); } catch (err) { inputs.from.classList.add('bad'); msg = 'x från: ' + err.message; }
      try { to = M.evaluate(inputs.to.value, {}); } catch (err) { inputs.to.classList.add('bad'); msg = msg || 'till: ' + err.message; }
      try { step = M.evaluate(inputs.step.value, {}); } catch (err) { inputs.step.classList.add('bad'); msg = msg || 'steg: ' + err.message; }
      if (!msg && !(step > 0)) { inputs.step.classList.add('bad'); msg = 'Steget måste vara större än 0.'; }
      if (!msg && to < from) { inputs.to.classList.add('bad'); msg = 'Slutvärdet måste vara större än startvärdet.'; }
      const count = msg ? 0 : Math.floor((to - from) / step + 1e-9) + 1;
      if (!msg && count > MAX_ROWS) { inputs.step.classList.add('bad'); msg = 'Det blir ' + count + ' rader. Välj ett större steg så att det blir högst ' + MAX_ROWS + '.'; }
      errBox.textContent = msg; errBox.hidden = !msg;
      if (msg) return;
      const fns = graph.active();
      if (!fns.length) { wrap.append(el('p', { class: 'muted mt-tablenote', text: 'Skriv en funktion ovanför för att få en tabell.' })); return; }
      const head = el('tr', {}, [el('th', { text: 'x' })].concat(fns.map((f) => el('th', { text: 'y = ' + f.text.replace(/^\s*(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '').trim() }))));
      const body = el('tbody');
      for (let i = 0; i < count; i++) {
        const x = Number((from + i * step).toPrecision(12));
        body.append(el('tr', {}, [el('td', { text: M.fmt(x) })].concat(fns.map((f) => {
          const y = graph.evalAt(f, x);
          return Number.isFinite(y) ? el('td', { text: fmt(y) }) : el('td', { class: 'mt-undef', text: 'finns inte' });
        }))));
      }
      wrap.append(el('table', {}, [el('thead', {}, [head]), body]));
    }
    Object.values(inputs).forEach((i) => i.addEventListener('input', render));
    graph.onChange(render);
    onDecChange.push(render);
    render();
    return { render };
  })();

  // ------------------------------------------------------------------ formler

  const EXAMPLES = {
    pythagoras: { a: '3', b: '4', c: '5', x: '3', y: '4', z: '5' },
    rektangel: { b: '6', h: '4' }, triangel: { b: '6', h: '4' }, parallellogram: { a: '4', b: '6', h: '4' },
    cirkel: { r: '5', d: '10', O: '31,4', A: '78,5' },
    volym: { l: '4', b: '3', h: '5', s: '3', r: '2' },
    avstand: { x1: '1', y1: '2', x2: '4', y2: '6' },
    trigonometri: { a: '3', b: '4', A: '30', c: '10' },
    procent: { p: '20', y: '150', x: '30', a: '80', b: '100', v: '200', n: '240' },
    statistik: { list: '3 5 5 8 12' },
    hastighet: { v: '60', t: '2,5', s: '150', k: '90', m: '25' },
    linje: { x1: '1', y1: '2', x2: '3', y2: '6', k: '2', m: '-1', x: '3' },
    andragrad: { p: '-3', q: '2', a: '1', b: '-3', c: '2' },
  };

  function triangleSvg(fig) {
    const W = 330, H = 215, padL = 74, padR = 78, padT = 38, padB = 44;
    let ratio = fig.a / fig.b;
    if (!Number.isFinite(ratio) || ratio <= 0) ratio = 0.75;
    ratio = Math.min(3.3, Math.max(0.3, ratio));
    const maxW = W - padL - padR, maxH = H - padT - padB;
    let bw = maxW, ah = bw * ratio;
    if (ah > maxH) { ah = maxH; bw = ah / ratio; }
    const C = { x: padL, y: H - padB }, A = { x: padL + bw, y: H - padB }, B = { x: padL, y: H - padB - ah };
    const svg = el('svg:svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mt-figure', role: 'img', 'aria-label': 'Rätvinklig triangel med sidorna a, b och c' });
    svg.append(el('svg:polygon', { class: 'tri', points: [C, A, B].map((p) => p.x + ',' + p.y).join(' ') }));
    svg.append(el('svg:path', { class: 'rt', d: 'M' + (C.x + 13) + ' ' + C.y + ' v-13 h-13' }));
    const label = (name, v, x, y, anchor) => {
      const t = el('svg:text', { x, y, 'text-anchor': anchor, class: fig.unknown === name ? 'q' : '' });
      t.textContent = name + (Number.isFinite(v) ? ' = ' + M.short(v) : '');
      return t;
    };
    svg.append(label('a', fig.a, C.x - 10, (B.y + C.y) / 2 + 5, 'end'));
    svg.append(label('b', fig.b, (C.x + A.x) / 2, C.y + 24, 'middle'));
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, len = Math.hypot(ah, bw) || 1;
    svg.append(label('c', fig.c, mx + ah / len * 14, my - bw / len * 14 + 4, 'start'));
    const ang = (name, v, x, y, anchor) => {
      if (!Number.isFinite(v)) return;
      const t = el('svg:text', { x, y, 'text-anchor': anchor, class: 'ang' });
      t.textContent = name + ' = ' + M.fmt(Number(v.toFixed(1))) + '°';
      svg.append(t);
    };
    ang('A', fig.A, A.x + 8, A.y + 5, 'start');
    ang('B', fig.B, B.x + 8, B.y - 8, 'start');
    return svg;
  }

  const formulas = (() => {
    const picker = $('#formula-picker'), card = $('#formula-card');
    const values = {};                           // "formel.fält" -> text, så att värdena finns kvar när man byter läge
    let current = M.FORMULAS[0], modeId = current.modes[0].id;

    function val(f, id) { const k = f.id + '.' + id; return values[k] !== undefined ? values[k] : ((EXAMPLES[f.id] || {})[id] || ''); }

    function select(id, mode, push) {
      current = M.FORMULAS.find((f) => f.id === id) || M.FORMULAS[0];
      modeId = current.modes.some((m) => m.id === mode) ? mode : current.modes[0].id;
      if (push) setHash('formler/' + current.id);
      render();
    }

    function renderPicker() {
      picker.textContent = '';
      const groups = [];
      M.FORMULAS.forEach((f) => { let g = groups.find((x) => x.name === f.group); if (!g) { g = { name: f.group, items: [] }; groups.push(g); } g.items.push(f); });
      groups.forEach((g) => picker.append(el('div', {}, [
        el('h3', { text: g.name }),
        el('div', { class: 'mt-chips' }, g.items.map((f) => el('button', { type: 'button', class: 'mt-chip' + (f.id === current.id ? ' on' : ''), text: f.title,
          'aria-pressed': String(f.id === current.id), onclick: () => select(f.id, null, true) }))),
      ])));
    }

    function render() {
      renderPicker();
      card.textContent = '';
      card.classList.add('mt-card');
      card.append(el('h2', { text: current.title }), el('p', { class: 'muted', text: current.blurb }));
      if (current.modes.length > 1) {
        const group = 'mode-' + current.id;
        card.append(el('div', { class: 'mt-modes', role: 'radiogroup', 'aria-label': 'Vad vill du räkna ut?' }, current.modes.map((m) => {
          const radio = el('input', { type: 'radio', name: group, value: m.id, checked: m.id === modeId });
          radio.addEventListener('change', () => { modeId = m.id; render(); });
          return el('label', {}, [radio, el('span', { text: m.label })]);
        })));
      }
      const mode = current.modes.find((m) => m.id === modeId);
      const fields = el('div', { class: 'mt-fields' });
      mode.inputs.forEach((inp) => {
        const common = { autocomplete: 'off', spellcheck: 'false', 'aria-label': inp.label };
        const control = inp.type === 'list'
          ? el('textarea', Object.assign({ 'data-field': inp.id, placeholder: 'till exempel 3 5 5 8 12' }, common))
          : el('input', Object.assign({ type: 'text', 'data-field': inp.id, inputmode: inp.min === 'pos' || inp.min === 'nonneg' ? 'decimal' : 'text', autocapitalize: 'off' }, common));
        control.value = val(current, inp.id);
        control.addEventListener('input', () => { values[current.id + '.' + inp.id] = control.value; update(); });
        fields.append(el('label', { class: inp.type === 'list' ? 'wide' : '' }, [inp.label, control]));
      });
      card.append(fields, el('div', { id: 'formula-out', 'aria-live': 'polite' }));
      update();
    }

    function update() {
      const out = $('#formula-out', card);
      if (!out) return;
      out.textContent = '';
      const mode = current.modes.find((m) => m.id === modeId);
      const raw = {};
      mode.inputs.forEach((inp) => { raw[inp.id] = val(current, inp.id); });
      const r = M.runFormula(current, modeId, raw);
      $$('[data-field]', card).forEach((c) => c.classList.toggle('bad', r.status === 'error' && r.field === c.dataset.field));
      if (r.status === 'empty') { out.append(el('p', { class: 'muted', text: 'Fyll i värdena så räknar jag ut svaret.' })); return; }
      if (r.status === 'error') { out.append(el('div', { class: 'notebox redo', role: 'alert', text: r.error })); return; }
      const results = el('dl', { class: 'mt-results' });
      r.results.forEach((x) => results.append(el('dt', { text: x.label }), el('dd', { text: x.text !== undefined ? x.text : fmt(x.value) + x.suffix })));
      const steps = el('details', { open: true }, [el('summary', { text: 'Så räknar vi' }), el('ol', { class: 'mt-steps' }, r.steps.map((s) => el('li', { text: s })))]);
      const left = el('div', {}, [results, steps]);
      const wrapper = el('div', { class: 'mt-out' + (r.figure && current.figure ? ' has-figure' : '') }, [left]);
      if (r.figure && current.figure) wrapper.append(triangleSvg(r.figure));
      out.append(wrapper);
      if (r.plot) {
        out.append(el('div', { class: 'mt-actions' }, [el('button', { type: 'button', class: 'ghost', text: 'Rita i grafen',
          onclick: () => { graph.setFunctions([r.plot.expr]); showTab('grafer', true); } })]));
      }
    }

    onDecChange.push(update);
    return { select, render, ids: M.FORMULAS.map((f) => f.id), currentId: () => current.id };
  })();

  // ------------------------------------------------------------------ perfekta tal

  const perfect = (() => {
    const P = window.Perfekta;
    if (!P) return null;
    const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    const sup = (n) => String(n).replace(/\d/g, (d) => SUP[d]);
    const pow = (p) => '2' + sup(p);                                  // 2ᵖ
    const mers = (p) => pow(p) + ' − 1';                              // 2ᵖ − 1
    const plural = (n, one, many) => P.fmt(n) + ' ' + (n === 1 ? one : many);

    // Ett långt tal kortas till början … slutet, så att raden går att läsa.
    function short(value) {
      const s = value.toString();
      if (s.length <= 36) return P.fmt(value);
      return P.groupDigits(s.slice(0, 12)) + ' … ' + P.groupDigits(s.slice(-12)) + ' (' + P.fmt(s.length) + ' siffror)';
    }

    const KNOWN_SMALL = new Map(P.KNOWN.filter((k) => k.p <= 31).map((k) => [P.perfectNumber(k.p).toString(), k]));
    const when = (k) => (k.year === 0 ? 'Det har varit känt sedan antiken.' : 'Det hittades ' + k.year + (k.by === 'okänd' ? '.' : ' av ' + k.by + '.'));

    // ---- vilka tal eleven själv har byggt (bara i den här webbläsaren)
    const found = new Set(store.get('pfFound', '').split(',').filter((x) => /^\d+$/.test(x)).map(Number));
    function markFound(p) {
      if (found.has(p)) return;
      found.add(p);
      store.set('pfFound', Array.from(found).sort((a, b) => a - b).join(','));
      renderKnown();
    }

    // ---- Är talet perfekt?
    const checkForm = $('#pf-check-form'), checkInput = $('#pf-check-input'), checkOut = $('#pf-check-out');

    function sumLine(divs, sum) {
      if (divs.length <= 40) return divs.map((d) => P.fmt(d)).join(' + ') + ' = ' + P.fmt(sum);
      return divs.slice(0, 15).map((d) => P.fmt(d)).join(' + ') + ' + … + ' + divs.slice(-3).map((d) => P.fmt(d)).join(' + ') + ' = ' + P.fmt(sum);
    }

    function runCheck() {
      checkOut.textContent = '';
      const r = P.check(checkInput.value);
      if (r.status === 'empty') return;
      if (r.status === 'error') { checkOut.append(el('div', { class: 'notebox redo', role: 'alert', text: r.error })); return; }
      const n = P.fmt(r.n);
      if (r.n === 1) {
        checkOut.append(el('div', { class: 'notebox wait', text: '1 har inga delare utom sig självt, så summan blir 0. Talet 1 är inte perfekt.' }));
        return;
      }
      const head = r.kind === 'perfect' ? n + ' är ett perfekt tal! ✨'
        : r.kind === 'abundant' ? n + ' är inte perfekt. Summan blir för stor, så det är ett ymnigt tal.'
          : n + ' är inte perfekt. Summan blir för liten, så det är ett defekt tal.';
      checkOut.append(el('div', { class: 'notebox ' + (r.kind === 'perfect' ? 'good' : 'wait'), text: head }));
      const dl = el('dl', { class: 'mt-results' }, [
        el('dt', { text: 'Delare utom ' + n }), el('dd', { class: 'mt-sum', text: sumLine(r.divisors, r.sum) }),
        el('dt', { text: 'Antal' }), el('dd', { text: plural(r.divisors.length, 'delare', 'delare') }),
      ]);
      checkOut.append(dl);
      let note = '';
      if (r.divisors.length === 1) note = n + ' är ett primtal, så den enda delaren förutom talet självt är 1.';
      else if (r.kind === 'abundant') note = P.fmt(r.sum) + ' är ' + P.fmt(r.sum - r.n) + ' mer än ' + n + '.';
      else if (r.kind === 'deficient') note = P.fmt(r.sum) + ' är ' + P.fmt(r.n - r.sum) + ' mindre än ' + n + '.';
      else {
        const k = KNOWN_SMALL.get(String(r.n));
        if (k) note = 'Det är perfekt tal nummer ' + k.n + ', och det blir ' + pow(k.p - 1) + ' · (' + mers(k.p) + '). ' + when(k);
      }
      if (note) checkOut.append(el('p', { class: 'muted', text: note }));
    }

    checkForm.addEventListener('submit', (e) => { e.preventDefault(); runCheck(); });
    $$('[data-pf-try]').forEach((b) => b.addEventListener('click', () => { checkInput.value = b.dataset.pfTry; runCheck(); }));

    // ---- Bygg ett perfekt tal
    const buildForm = $('#pf-build-form'), buildInput = $('#pf-build-input'), buildOut = $('#pf-build-out');
    let job = 0;

    function digitsBox(value, label) {
      const text = P.groupDigits(value.toString(), ' ');             // vanligt mellanrum, så att raden bara bryts mellan grupperna
      const box = el('div', { class: 'mt-digits', tabindex: '0', role: 'textbox', 'aria-readonly': 'true', 'aria-label': label, text });
      const copy = el('button', { type: 'button', class: 'ghost small', text: 'Kopiera talet' });
      copy.addEventListener('click', () => {
        const done = () => { copy.textContent = 'Kopierat ✓'; setTimeout(() => { copy.textContent = 'Kopiera talet'; }, 1800); };
        try { navigator.clipboard.writeText(value.toString()).then(done, () => { copy.textContent = 'Det gick inte att kopiera'; }); }
        catch (e) { copy.textContent = 'Det gick inte att kopiera'; }
      });
      return el('div', {}, [box, el('div', { class: 'mt-actions' }, [copy])]);
    }

    function showBuild(r) {
      buildOut.textContent = '';
      if (r.status === 'error') { buildOut.append(el('div', { class: 'notebox redo', role: 'alert', text: r.error })); return; }
      const p = r.p;
      if (r.status === 'p-not-prime') {
        const b = p / r.factor;
        buildOut.append(el('div', { class: 'notebox redo', text: 'Det blir inget perfekt tal med p = ' + P.fmt(p) + '.' }));
        buildOut.append(el('p', { text: P.fmt(p) + ' är inget primtal (' + P.fmt(p) + ' = ' + r.factor + ' · ' + P.fmt(b) + '). Då går ' + mers(p) + ' = ' + short(r.mersenne)
          + ' alltid att dela med ' + mers(r.factor) + ' = ' + short(r.divisor) + ', så det är inte heller något primtal.' }));
        buildOut.append(el('p', { class: 'muted', text: 'Tips: p måste vara ett primtal (2, 3, 5, 7, 11, 13 …). Men det räcker inte alltid, prova p = 11.' }));
        return;
      }
      if (r.status === 'not-prime') {
        buildOut.append(el('div', { class: 'notebox redo', text: 'Det blir inget perfekt tal med p = ' + P.fmt(p) + '.' }));
        if (r.factor) {
          const other = r.mersenne / r.factor;
          buildOut.append(el('p', { text: 'p = ' + P.fmt(p) + ' är ett primtal, men ' + mers(p) + ' = ' + short(r.mersenne) + ' är det inte: det går att dela med '
            + short(r.factor) + '. ' + short(r.mersenne) + ' = ' + short(r.factor) + ' · ' + short(other) + '.' }));
        } else {
          buildOut.append(el('p', { text: 'p = ' + P.fmt(p) + ' är ett primtal, men Lucas–Lehmer-testet visar att ' + mers(p) + ' inte är det. Dess delare är så stora att de är svåra att hitta.' }));
        }
        buildOut.append(el('p', { class: 'muted', text: 'Så är det för de flesta primtal p. Det är därför perfekta tal är så sällsynta.' }));
        return;
      }
      // perfekt!
      const k = r.known;
      buildOut.append(el('div', { class: 'notebox good', text: 'Ja! ' + mers(p) + ' är ett primtal, så du har byggt ett perfekt tal! ✨' }));
      const dl = el('dl', { class: 'mt-results' }, [
        el('dt', { text: mers(p) }), el('dd', { text: short(r.mersenne) }),
        el('dt', { text: 'Perfekt tal' }), el('dd', { text: r.digits <= 36 ? P.fmt(r.perfect) : plural(r.digits, 'siffra', 'siffror') }),
      ]);
      buildOut.append(dl);
      const steps = [
        mers(p) + ' = ' + short(r.mersenne),
        p === 2 ? '3 är ett primtal' : 'Lucas–Lehmer-testet: börja med 4 och räkna s² − 2 (med resten vid division med ' + mers(p) + ') ' + plural(p - 2, 'gång', 'gånger') + '. Det blir 0, alltså är ' + mers(p) + ' ett primtal.',
        pow(p - 1) + ' = ' + short(1n << BigInt(p - 1)),
        pow(p - 1) + ' · (' + mers(p) + ') = ' + short(r.perfect),
      ];
      buildOut.append(el('details', { open: true }, [el('summary', { text: 'Så räknar vi' }), el('ol', { class: 'mt-steps' }, steps.map((s) => el('li', { text: s })))]));
      if (k) buildOut.append(el('p', { text: 'Det här är perfekt tal nummer ' + k.n + ' av de ' + P.KNOWN.length + ' kända. ' + when(k) }));
      if (r.digits > 36) buildOut.append(digitsBox(r.perfect, 'Det perfekta talet med alla siffror'));
      if (r.perfect <= BigInt(P.MAX_DIVISOR_N)) {
        buildOut.append(el('div', { class: 'mt-actions' }, [el('button', { type: 'button', class: 'ghost', text: 'Kolla att summan av delarna stämmer',
          onclick: () => { checkInput.value = r.perfect.toString(); runCheck(); checkForm.scrollIntoView({ behavior: 'smooth', block: 'start' }); } })]));
      }
      markFound(p);
    }

    function runBuild() {
      const raw = buildInput.value.replace(/[\s\u00a0\u202f]/g, '');
      if (raw === '') { buildOut.textContent = ''; return; }
      const p = /^\d+$/.test(raw) ? Number(raw) : NaN;
      const id = ++job;
      buildOut.textContent = '';
      if (Number.isInteger(p) && p > 2000 && p <= P.MAX_P && P.isSmallPrime(p)) {
        buildOut.append(el('p', { class: 'muted', text: 'Räknar … ' + mers(p) + ' har ' + P.fmt(P.mersenneDigits(p)) + ' siffror, så det kan ta en stund.' }));
      }
      // vänta ett ögonblick så att "Räknar …" hinner synas innan webbläsaren är upptagen
      setTimeout(() => { if (id === job) showBuild(P.build(p)); }, 30);
    }

    buildForm.addEventListener('submit', (e) => { e.preventDefault(); runBuild(); });
    function buildFor(p) { buildInput.value = String(p); runBuild(); buildForm.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    $$('[data-pf-p]').forEach((b) => b.addEventListener('click', () => { buildInput.value = b.dataset.pfP; runBuild(); }));

    // ---- Alla kända
    const knownTable = $('#pf-known'), foundNote = $('#pf-found');
    $('#pf-known-count').textContent = String(P.KNOWN.length);

    function renderKnown() {
      knownTable.textContent = '';
      const head = el('tr', {}, ['Nr', 'p', 'Hittat', 'Av', 'Siffror i talet'].map((t) => el('th', { scope: 'col', text: t })));
      const body = el('tbody');
      P.KNOWN.forEach((k) => {
        const pCell = k.p <= P.MAX_P
          ? el('button', { type: 'button', class: 'mt-link', text: P.fmt(k.p), 'aria-label': 'Bygg perfekt tal med p = ' + k.p, onclick: () => buildFor(k.p) })
          : document.createTextNode(P.fmt(k.p));
        body.append(el('tr', { class: found.has(k.p) ? 'mt-mine' : null }, [
          el('td', { text: (found.has(k.p) ? '★ ' : '') + k.n }),
          el('td', {}, [pCell]),
          el('td', { text: k.year === 0 ? 'antiken' : String(k.year) }),
          el('td', { class: 'mt-by', text: k.by }),
          el('td', { text: P.fmt(P.perfectDigits(k.p)) }),
        ]));
      });
      knownTable.append(el('thead', {}, [head]), body);
      const mine = P.KNOWN.filter((k) => found.has(k.p)).length;
      foundNote.textContent = mine ? 'Du har byggt ' + mine + ' av de ' + P.KNOWN.length + ' kända perfekta talen.' : '';
      foundNote.hidden = !mine;
    }
    renderKnown();

    return { focus: () => checkInput.focus() };
  })();

  // ------------------------------------------------------------------ flikar och adress

  const TABS = perfect ? ['rakna', 'grafer', 'formler', 'perfekta'] : ['rakna', 'grafer', 'formler'];
  let tab = null;

  function setHash(h) { try { history.replaceState(null, '', '#' + h); } catch (e) { /* ok */ } }

  function showTab(name, push) {
    if (!TABS.includes(name)) name = 'rakna';
    tab = name;
    TABS.forEach((t) => {
      const on = t === name;
      $('#tab-' + t).hidden = !on;
      const b = $('#tabbtn-' + t);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    if (push) setHash(name === 'formler' ? 'formler/' + formulas.currentId() : name);
    if (name === 'grafer') graph.schedule();
    if (name === 'rakna' && !('ontouchstart' in window)) calc.focus();
    if (name === 'perfekta' && !('ontouchstart' in window)) perfect.focus();
  }

  $$('[role=tab]', app).forEach((b) => {
    b.addEventListener('click', () => showTab(b.dataset.tab, true));
    b.addEventListener('keydown', (e) => {
      const i = TABS.indexOf(b.dataset.tab);
      const next = e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length] : e.key === 'ArrowLeft' ? TABS[(i + TABS.length - 1) % TABS.length] : null;
      if (next) { e.preventDefault(); showTab(next, true); $('#tabbtn-' + next).focus(); }
    });
  });

  function fromHash() {
    const [t, rest] = location.hash.replace(/^#/, '').split('/');
    if (t === 'formler' && rest && formulas.ids.includes(rest)) formulas.select(rest, null, false);
    showTab(TABS.includes(t) ? t : 'rakna', false);
  }
  window.addEventListener('hashchange', fromHash);

  formulas.render();
  app.hidden = false;
  fromHash();
})();
