/* Harold Lucian bundle. Each init function is a Lucian UX/UI Prompt element script (MIT License (c) 2026 Seokwoooo, https://lucianlabs.dev/uxui-prompt/), ported unchanged except that it receives its root element instead of reading document.currentScript, and that the Lucian violet literals are swapped for cyan. */
(function () {
  var R = {};
  /* Button · Lucian UX/UI Prompt #438 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#438 */
  R['438'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var b = root.querySelector('.u438-b'), lbl = root.querySelector('.u438-l'), live = root.querySelector('.u438-live');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T = { busy: 'Publishing', ok: 'Published' };
  var full = 0, t1 = 0, t2 = 0, t3 = 0;
  function measure() {
    if (b.dataset.s !== 'idle') return;
    b.style.setProperty('--w', 'auto');
    var w = lbl.getBoundingClientRect().width / (root.getBoundingClientRect().width / root.offsetWidth || 1);
    if (!w) { full = 0; return; }
    full = Math.ceil(w);
    b.style.setProperty('--w', full + 'px');
  }
  function set(s) {
    b.dataset.s = s;
    if (s === 'busy') { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); }
    else b.removeAttribute('aria-busy');
    if (s === 'idle') b.removeAttribute('aria-disabled');
  }
  b.addEventListener('pointerdown', function (e) { if (e.button === 0 && b.dataset.s === 'idle') b.classList.add('is-down'); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { b.addEventListener(t, function () { b.classList.remove('is-down'); }); });
  b.addEventListener('click', function () {
    if (b.dataset.s !== 'idle') return;
    if (!full) measure();
    b.classList.remove('is-down', 'is-grow');
    set('busy');
    b.style.setProperty('--w', '48px');
    live.textContent = T.busy;
    clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
    t1 = setTimeout(function () {
      if (!root.isConnected) return;
      set('ok');
      live.textContent = T.ok;
      t2 = setTimeout(function () {
        if (!root.isConnected) return;
        b.classList.add('is-grow');
        set('idle');
        b.style.setProperty('--w', full + 'px');
        t3 = setTimeout(function () { if (root.isConnected) b.classList.remove('is-grow'); }, rm ? 0 : 700);
      }, rm ? 600 : 1000);
    }, rm ? 400 : 1350);
  });
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (root.isConnected) measure(); });
})();
};
  /* SelectionControls · Lucian UX/UI Prompt #433 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#433 */
  R['433'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var uid = 'u433' + Math.random().toString(36).slice(2, 7);
  root.querySelectorAll('input[type="radio"]').forEach(function (r) { r.name = uid; });
  var sw = root.querySelector('.u433-sw-row');
  sw.addEventListener('pointerdown', function (e) { if (e.button === 0) sw.classList.add('is-press'); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { sw.addEventListener(t, function () { sw.classList.remove('is-press'); }); });
  sw.querySelector('input').addEventListener('keydown', function (e) { if (e.key === ' ') sw.classList.add('is-press'); });
  sw.querySelector('input').addEventListener('keyup', function () { sw.classList.remove('is-press'); });
})();
};
  /* Tabs · Lucian UX/UI Prompt #416 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#416 */
  R['416'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var tl = root.querySelector('.u416-tl'), th = root.querySelector('.u416-th');
  var tabs = Array.prototype.slice.call(root.querySelectorAll('.u416-tab'));
  var pns = Array.prototype.slice.call(root.querySelectorAll('.u416-pn'));
  var uid = 'u416-' + Math.random().toString(36).slice(2, 7);
  var cur = 0;
  tabs.forEach(function (t, i) { t.id = uid + '-t' + i; pns[i].id = uid + '-p' + i; t.setAttribute('aria-controls', pns[i].id); pns[i].setAttribute('aria-labelledby', t.id); });
  function thumb(i, dir) {
    var t = tabs[i], W = tl.clientWidth;
    th.style.setProperty('--tl', dir > 0 ? '.62s' : '.38s');
    th.style.setProperty('--tr', dir > 0 ? '.38s' : '.62s');
    th.style.setProperty('--l', t.offsetLeft + 'px');
    th.style.setProperty('--r', (W - t.offsetLeft - t.offsetWidth) + 'px');
  }
  function select(i, focus) {
    if (i === cur) { if (focus) tabs[i].focus({ preventScroll: true }); return; }
    var d = i > cur ? 1 : -1, old = pns[cur], nw = pns[i];
    old.style.setProperty('--d', -d); old.classList.remove('is-on');
    nw.style.transition = 'none'; nw.style.setProperty('--d', d); void nw.offsetWidth; nw.style.transition = '';
    nw.classList.add('is-on');
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    thumb(i, d);
    cur = i;
    if (focus) tabs[i].focus({ preventScroll: true });
  }
  tabs.forEach(function (t, i) { t.addEventListener('click', function () { select(i); }); });
  tl.addEventListener('keydown', function (e) {
    var n = tabs.length, to = e.key === 'ArrowRight' ? cur + 1 : e.key === 'ArrowLeft' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (to === null) return;
    e.preventDefault(); select((to + n) % n, true);
  });
  th.style.transition = 'none'; thumb(0, 1); void th.offsetWidth; th.style.transition = '';
})();
};
  /* Select · Lucian UX/UI Prompt #031 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#031 */
  R['031'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var btn = root.querySelector('.u031-btn');
  var list = root.querySelector('.u031-list');
  var hl = root.querySelector('.u031-hl');
  var save = root.querySelector('.u031-save');
  var OPTS = [['KO', '한국어', 'South Korea', 'linear-gradient(140deg,#5B8CFF,#E5484D)'], ['EN', 'English', 'United States', 'linear-gradient(140deg,#3D6BFF,#FF6B6B)'], ['JA', '日本語', 'Japan', 'linear-gradient(140deg,#FF7A93,#F0264D)'], ['ES', 'Español', 'Spain', 'linear-gradient(140deg,#FFB547,#E5484D)'], ['FR', 'Français', 'France', 'linear-gradient(140deg,#5B8CFF,#0EA5C6)']];
  var uid = 'u031-' + Math.random().toString(36).slice(2, 7);
  var sel = 1, act = 1, typed = '', tt = 0;
  list.id = uid;
  btn.setAttribute('aria-controls', uid);
  var items = OPTS.map(function (o, i) {
    var li = document.createElement('li');
    li.className = 'u031-o';
    li.id = uid + '-' + i;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === sel));
    li.innerHTML = '<span class="u031-flag" style="--c:' + o[3] + '" aria-hidden="true">' + o[0] + '</span>' + o[1] + '<small>' + o[2] + '</small><svg class="u031-ck" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 9.5l3.5 3.5L14 6"/></svg>';
    li.addEventListener('pointermove', function () { if (act !== i) { act = i; mark(); } });
    li.addEventListener('click', function () { choose(i); });
    list.appendChild(li);
    return li;
  });
  function mark() {
    hl.style.setProperty('--i', act);
    list.setAttribute('aria-activedescendant', items[act].id);
  }
  function open() {
    root.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    list.classList.add('is-open');
    act = sel; mark();
    list.focus({ preventScroll: true });
  }
  function close(refocus) {
    root.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
    list.classList.remove('is-open');
    if (refocus) btn.focus({ preventScroll: true });
  }
  function choose(i) {
    sel = i;
    items.forEach(function (li, k) { li.setAttribute('aria-selected', String(k === i)); });
    var o = OPTS[i];
    btn.querySelector('.u031-flag').textContent = o[0];
    btn.querySelector('.u031-flag').style.setProperty('--c', o[3]);
    btn.querySelector('.u031-v b').textContent = o[1];
    btn.querySelector('.u031-v small').textContent = o[2];
    var v = btn.querySelector('.u031-v');
    if (v.animate) v.animate([{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.34,1.45,.64,1)' });
    close(true);
  }
  btn.addEventListener('click', function () { list.classList.contains('is-open') ? close(true) : open(); });
  btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  list.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(items.length - 1, act + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, act - 1); mark(); }
    else if (e.key === 'Home') { e.preventDefault(); act = 0; mark(); }
    else if (e.key === 'End') { e.preventDefault(); act = items.length - 1; mark(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(act); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') close(false);
    else if (e.key.length === 1) {
      typed += e.key.toLowerCase();
      clearTimeout(tt); tt = setTimeout(function () { typed = ''; }, 600);
      var hit = OPTS.findIndex(function (o) { return o[1].toLowerCase().indexOf(typed) === 0 || o[0].toLowerCase().indexOf(typed) === 0; });
      if (hit >= 0) { act = hit; mark(); }
    }
  });
  list.addEventListener('blur', function () { setTimeout(function () { if (!root.contains(document.activeElement)) close(false); }, 0); });
  document.addEventListener('pointerdown', function (e) { if (root.isConnected && list.classList.contains('is-open') && !root.querySelector('.u031-f').contains(e.target)) close(false); });
  save.addEventListener('click', function () { save.textContent = 'Saved'; setTimeout(function () { if (root.isConnected) save.textContent = 'Save'; }, 1400); });
})();
};
  /* DatePicker · Lucian UX/UI Prompt #431 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#431 */
  R['431'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var q = function (s) { return root.querySelector(s); };
  var hdT = q('.u431-hd b'), navs = root.querySelectorAll('.u431-nav'), wk = q('.u431-wk'), grid = q('.u431-g'), selEl = q('.u431-sel'), live = q('.u431-live');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T = { head: '{M} {y}', aria: '{W}, {M} {d}, {y}', today: ', today' };
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  var WDF = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var first = new Date(today.getFullYear(), today.getMonth(), 1), last = new Date(today.getFullYear(), today.getMonth() + 4, 0);
  var sel = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2), view = new Date(sel.getFullYear(), sel.getMonth(), 1);
  wk.innerHTML = WD.map(function (w) { return '<span>' + w + '</span>'; }).join('');
  function key(d) { return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); }
  function fill(t, d) { return t.replace('{y}', d.getFullYear()).replace('{M}', MON[d.getMonth()]).replace('{d}', d.getDate()).replace('{W}', WDF[d.getDay()]); }
  function btn(day) { return grid.querySelector('[data-day="' + day + '"]'); }
  function inView(d) { return !!d && d.getFullYear() === view.getFullYear() && d.getMonth() === view.getMonth(); }
  function moveSel(jump) {
    var b = inView(sel) ? btn(sel.getDate()) : null;
    selEl.classList.toggle('is-jump', !!jump);
    if (b) { selEl.style.setProperty('--sx', b.offsetLeft + 'px'); selEl.style.setProperty('--sy', b.offsetTop + 'px'); }
    selEl.style.setProperty('--ss', b ? 1 : 0);
    if (jump) { void selEl.offsetWidth; selEl.classList.remove('is-jump'); }
  }
  function render(dir) {
    var y = view.getFullYear(), m = view.getMonth(), off = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), html = '';
    for (var i = 0; i < 42; i++) {
      var day = i - off + 1;
      if (day < 1 || day > n) { html += '<span role="gridcell"></span>'; continue; }
      var d = new Date(y, m, day), isT = key(d) === key(today), ok = key(d) >= key(today) && key(d) <= key(last), isS = !!sel && key(d) === key(sel);
      html += '<button type="button" role="gridcell" class="u431-d" data-day="' + day + '" tabindex="-1" aria-selected="' + isS + '"' + (isT ? ' aria-current="date"' : '') + ' aria-label="' + fill(T.aria, d) + (isT ? T.today : '') + '"' + (ok ? '' : ' disabled') + '>' + day + '</button>';
    }
    grid.innerHTML = html;
    var focusDay = inView(sel) ? sel.getDate() : (inView(today) ? today.getDate() : 1), fb = btn(focusDay);
    if (fb && !fb.disabled) fb.tabIndex = 0; else { var en = grid.querySelector('.u431-d:not(:disabled)'); if (en) en.tabIndex = 0; }
    hdT.textContent = fill(T.head, view);
    navs[0].disabled = key(view) <= key(first);
    navs[1].disabled = view.getFullYear() * 12 + m >= last.getFullYear() * 12 + last.getMonth();
    grid.classList.remove('is-l', 'is-r');
    if (dir && !rm) { void grid.offsetWidth; grid.classList.add(dir > 0 ? 'is-l' : 'is-r'); }
    moveSel(true);
  }
  function pick(d, focus) {
    var prev = sel;
    sel = d;
    Array.prototype.forEach.call(grid.querySelectorAll('.u431-d'), function (b) { var on = +b.dataset.day === d.getDate(); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    moveSel(!inView(prev));
    if (!rm) { selEl.animate([{ borderRadius: '50%', filter: 'brightness(1.15)' }, { borderRadius: '50%', filter: 'none' }], { duration: 400 }); }
    live.textContent = fill(T.aria, d);
    if (focus) btn(d.getDate()).focus({ preventScroll: true });
  }
  function shift(n) {
    var nv = new Date(view.getFullYear(), view.getMonth() + n, 1);
    if (key(nv) < key(first) || key(nv) > key(last)) return false;
    view = nv; render(n); return true;
  }
  navs[0].addEventListener('click', function () { shift(-1); });
  navs[1].addEventListener('click', function () { shift(1); });
  grid.addEventListener('click', function (e) { var b = e.target.closest('.u431-d'); if (b && !b.disabled) pick(new Date(view.getFullYear(), view.getMonth(), +b.dataset.day), false); });
  grid.addEventListener('keydown', function (e) {
    var b = e.target.closest('.u431-d');
    if (!b) return;
    var cur = new Date(view.getFullYear(), view.getMonth(), +b.dataset.day), nd = null;
    var mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
    if (mv) nd = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + mv);
    else if (e.key === 'PageDown' || e.key === 'PageUp') nd = new Date(cur.getFullYear(), cur.getMonth() + (e.key === 'PageDown' ? 1 : -1), Math.min(cur.getDate(), 28));
    else return;
    e.preventDefault(); e.stopPropagation();
    if (key(nd) < key(today)) nd = new Date(today);
    if (key(nd) > key(last)) nd = new Date(last);
    var dir = (nd.getFullYear() * 12 + nd.getMonth()) - (view.getFullYear() * 12 + view.getMonth());
    if (dir) { view = new Date(nd.getFullYear(), nd.getMonth(), 1); render(dir); }
    pick(nd, true);
  });
  render(0);
})();
};
  /* TextField · Lucian UX/UI Prompt #434 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#434 */
  R['434'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var q = function (s) { return root.querySelector(s); };
  var w = q('.u434-w'), f = q('.u434-f'), input = q('.u434-in'), lb = q('.u434-lb'), h = q('.u434-msg .h'), e = q('.u434-msg .e'), s = q('.u434-msg .s');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T = { bad: 'That doesn’t look like an email', ok: 'Looks good, you can use this one', help: 'A work email joins your team right away' };
  var uid = 'u434' + Math.random().toString(36).slice(2, 7);
  input.id = uid; lb.htmlFor = uid;
  h.textContent = T.help; e.textContent = T.bad; s.textContent = T.ok;
  var msg = q('.u434-msg'); msg.id = uid + 'm'; input.setAttribute('aria-describedby', msg.id);
  var timer = 0;
  function set(st) {
    w.dataset.s = st;
    f.classList.toggle('is-ok', st === 'ok');
    if (st === 'err') { f.classList.remove('is-err'); void f.offsetWidth; f.classList.add('is-err'); } else f.classList.remove('is-err');
    input.setAttribute('aria-invalid', st === 'err' ? 'true' : 'false');
    [h, e, s].forEach(function (x) { x.setAttribute('aria-hidden', 'true'); });
    ({ idle: h, err: e, ok: s })[st].removeAttribute('aria-hidden');
  }
  function check() {
    var v = input.value.trim();
    if (!v) { set('idle'); return; }
    set(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) ? 'ok' : 'err');
  }
  input.addEventListener('input', function () {
    clearTimeout(timer);
    f.classList.add('is-focus');
    if (w.dataset.s !== 'idle') set('idle');
    timer = setTimeout(function () { if (root.isConnected) check(); }, rm ? 300 : 800);
  });
  input.addEventListener('focus', function () { f.classList.add('is-focus'); });
  input.addEventListener('blur', function () { f.classList.remove('is-focus'); clearTimeout(timer); check(); });
  f.addEventListener('click', function () { f.classList.add('is-focus'); input.focus({ preventScroll: true }); });
  set('idle');
})();
};
  /* SearchField · Lucian UX/UI Prompt #429 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#429 */
  R['429'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var q = function (s) { return root.querySelector(s); };
  var input = q('.u429-in'), kbd = q('.u429-kb'), pill = q('.u429-pill'), lb = q('.u429-lb'), live = q('.u429-live');
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var uid = 'u429' + Math.random().toString(36).slice(2, 7);
  lb.id = uid + 'lb'; input.setAttribute('aria-controls', lb.id);
  kbd.textContent = mac ? '⌘K' : 'Ctrl K';
  var T = { none: 'No results', count: '{n} results' };
  var P = { doc: '<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', project: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 8v8M12 8v5M15.5 8v3"/>', job: '<rect x="3.5" y="7" width="17" height="12.5" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/>' };
  var DATA = [['doc', 'Design system guide', 'Design'], ['doc', 'Design review checklist', 'Design'], ['project', 'Design tokens v2', 'Project'], ['job', 'Hiring: product designer', 'Careers'], ['doc', 'Payment error playbook', 'Engineering'], ['doc', 'Onboarding guide', 'People'], ['project', 'H2 roadmap', 'Product'], ['person', 'Seoyeon Han', 'Designer']];
  var list = [], act = -1;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hl(s, t) { var i = s.toLowerCase().indexOf(t); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + t.length)) + '</mark>' + esc(s.slice(i + t.length)); }
  function setOpen(v) { root.classList.toggle('is-open', v); input.setAttribute('aria-expanded', v ? 'true' : 'false'); if (!v) input.removeAttribute('aria-activedescendant'); }
  function render() {
    var t = input.value.trim().toLowerCase();
    if (!t) { list = []; setOpen(false); return; }
    list = DATA.filter(function (d) { return d[1].toLowerCase().indexOf(t) >= 0 || d[2].toLowerCase().indexOf(t) >= 0; })
      .sort(function (a, b) { return (a[1].toLowerCase().indexOf(t) === 0 ? 0 : 1) - (b[1].toLowerCase().indexOf(t) === 0 ? 0 : 1); }).slice(0, 4);
    lb.innerHTML = list.length ? list.map(function (d, i) {
      var ic = d[0] === 'person' ? '<span class="u429-ic is-av" aria-hidden="true">' + esc(d[1].charAt(0)) + '</span>' : '<span class="u429-ic" aria-hidden="true"><svg viewBox="0 0 24 24">' + P[d[0]] + '</svg></span>';
      return '<div class="u429-o" role="option" id="' + uid + i + '" aria-selected="false" style="--i:' + i + '">' + ic + '<span class="u429-t">' + hl(d[1], t) + '</span><span class="u429-m">' + esc(d[2]) + '</span><span class="u429-en" aria-hidden="true">↵</span></div>';
    }).join('') : '<div class="u429-no">' + T.none + '</div>';
    var was = root.classList.contains('is-open');
    setOpen(true);
    if (!was) Array.prototype.forEach.call(lb.children, function (o) { o.style.animation = 'none'; void o.offsetWidth; o.style.animation = ''; });
    act = list.length ? 0 : -1;
    paint(true);
    live.textContent = list.length ? T.count.replace('{n}', list.length) : T.none;
  }
  function paint(jump) {
    Array.prototype.forEach.call(lb.querySelectorAll('.u429-o'), function (o, i) { o.setAttribute('aria-selected', i === act ? 'true' : 'false'); });
    if (jump) { pill.style.transition = 'none'; void pill.offsetWidth; }
    pill.style.setProperty('--py', (Math.max(0, act) * 40) + 'px');
    pill.style.setProperty('--po', act >= 0 ? 1 : 0);
    if (jump) { void pill.offsetWidth; pill.style.transition = ''; }
    if (act >= 0) input.setAttribute('aria-activedescendant', uid + act); else input.removeAttribute('aria-activedescendant');
  }
  function choose(i) {
    var d = list[i];
    if (!d) return;
    input.value = d[1];
    setOpen(false);
    live.textContent = d[1];
  }
  input.addEventListener('input', render);
  input.addEventListener('click', function () { if (!root.classList.contains('is-open') && input.value.trim()) render(); });
  input.addEventListener('keydown', function (e) {
    var open = root.classList.contains('is-open');
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && list.length) {
      e.preventDefault();
      if (!open) { render(); return; }
      act = (act + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      paint(false);
    } else if (e.key === 'Enter' && open && act >= 0) { e.preventDefault(); choose(act); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  });
  root.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); input.focus({ preventScroll: true }); input.select(); }
  });
  q('.u429-dd').addEventListener('mousedown', function (e) { e.preventDefault(); });
  lb.addEventListener('pointermove', function (e) {
    var o = e.target.closest('.u429-o');
    if (!o) return;
    var i = Array.prototype.indexOf.call(lb.children, o);
    if (i !== act) { act = i; paint(false); }
  });
  lb.addEventListener('click', function (e) { var o = e.target.closest('.u429-o'); if (o) choose(Array.prototype.indexOf.call(lb.children, o)); });
  root.addEventListener('focusout', function (e) { if (e.relatedTarget && !root.contains(e.relatedTarget)) setOpen(false); });
  render();
})();
};
  /* Toast · Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435 */
  R['435'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var tr = root.querySelector('.u435-tr'), rg = root.querySelector('.u435-rg');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T = { saved: 'Changes saved', undone: 'Undone', undo: 'Undo', close: 'Dismiss' };
  var H = 56, GAP = 8, LIFE = 4500, MAX = 3;
  var toasts = [], open = false, paused = false;

  function layout() {
    var live = toasts.filter(function (t) { return !t.gone; }), n = live.length;
    live.forEach(function (t, k) {
      var i = n - 1 - k;
      var y = open ? -i * (H + GAP) : -i * 11, s = open ? 1 : 1 - i * 0.055;
      t.el.style.setProperty('--y', y + 'px');
      t.el.style.setProperty('--s', s.toFixed(3));
      t.el.style.setProperty('--o', i < MAX ? 1 : 0);
      t.el.style.zIndex = String(20 - i);
      t.el.classList.toggle('is-back', !open && i > 0);
    });
    rg.style.height = (open && n > 1 ? n * H + (n - 1) * GAP : H + 20) + 'px';
  }
  function timer(t) {
    clearTimeout(t.tm);
    t.t0 = Date.now();
    if (!paused) t.tm = setTimeout(function () { if (root.isConnected) dismiss(t); }, t.left);
  }
  function bar(t, ms) {
    var pb = t.el.querySelector('.u435-pb');
    pb.innerHTML = '<i style="animation-duration:' + ms + 'ms"></i>';
    t.left = ms;
    timer(t);
  }
  function make(animate) {
    var el = document.createElement('div');
    el.className = 'u435-t';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="u435-ic" aria-hidden="true"><span class="ok"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg></span><span class="bk"><svg viewBox="0 0 24 24"><path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5h9a5.5 5.5 0 0 1 0 11H11"/></svg></span></span>' +
      '<span class="u435-tx"><b></b><b aria-hidden="true"></b></span><button type="button" class="u435-un"></button><button type="button" class="u435-x"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span class="u435-pb" aria-hidden="true"></span>';
    var bs = el.querySelectorAll('.u435-tx b');
    bs[0].textContent = T.saved; bs[1].textContent = T.undone;
    el.querySelector('.u435-un').textContent = T.undo;
    el.querySelector('.u435-x').setAttribute('aria-label', T.close);
    var t = { el: el };
    el.querySelector('.u435-x').addEventListener('click', function () { dismiss(t); });
    el.querySelector('.u435-un').addEventListener('click', function () {
      if (t.undone) return;
      t.undone = true;
      el.classList.add('is-undo');
      bs[0].setAttribute('aria-hidden', 'true'); bs[1].removeAttribute('aria-hidden');
      el.querySelector('.u435-x').focus({ preventScroll: true });
      bar(t, 2000);
    });
    swipe(t);
    toasts.push(t);
    if (animate && !rm) {
      el.classList.add('is-in');
      el.style.setProperty('--y', '84px'); el.style.setProperty('--s', '.9'); el.style.setProperty('--o', '0');
      el.style.transition = 'none';
      rg.appendChild(el);
      void el.offsetWidth;
      el.style.transition = '';
    } else rg.appendChild(el);
    bar(t, LIFE);
    var live = toasts.filter(function (x) { return !x.gone; });
    if (live.length > MAX) dismiss(live[0], 0, true);
    layout();
    return t;
  }
  function dismiss(t, dir, quiet) {
    if (t.gone) return;
    t.gone = true;
    clearTimeout(t.tm);
    var el = t.el;
    if (el.contains(document.activeElement)) { var other = toasts.filter(function (x) { return !x.gone; }).pop(); (other ? other.el.querySelector('.u435-x') : tr).focus({ preventScroll: true }); }
    el.style.pointerEvents = 'none';
    var done = function () { el.remove(); var i = toasts.indexOf(t); if (i >= 0) toasts.splice(i, 1); };
    layout();
    if (rm || !el.animate) { done(); return; }
    var y = el.style.getPropertyValue('--y') || '0px', s = el.style.getPropertyValue('--s') || '1';
    if (dir) {
      var v = Math.max(1.2, Math.abs(t.v || 0)), dist = 380, dur = Math.max(160, Math.min(320, dist / v));
      el.classList.add('is-drag');
      el.animate([{ transform: 'translate3d(' + (t.dx || 0) + 'px,' + y + ',0) scale(' + s + ')', opacity: 1 }, { transform: 'translate3d(' + dir * dist + 'px,' + y + ',0) scale(' + s + ') rotate(' + dir * 6 + 'deg)', opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = done;
    } else {
      el.animate([{ opacity: quiet ? 0 : 1 }, { transform: 'translate3d(0,calc(' + y + ' + 14px),0) scale(' + (s * 0.94) + ')', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = done;
    }
  }
  function swipe(t) {
    var el = t.el, on = false, x0 = 0, last = [];
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('button') || t.gone) return;
      on = true; x0 = e.clientX; t.dx = 0; t.v = 0; last = [[e.clientX, e.timeStamp]];
      el.classList.add('is-drag');
      try { el.setPointerCapture(e.pointerId); } catch (er) {  }
    });
    el.addEventListener('pointermove', function (e) {
      if (!on) return;
      var k = root.getBoundingClientRect().width / root.offsetWidth || 1;
      t.dx = (e.clientX - x0) / k;
      last.push([e.clientX, e.timeStamp]);
      if (last.length > 5) last.shift();
      el.style.setProperty('--x', t.dx.toFixed(1) + 'px');
      el.style.opacity = String(Math.max(0.35, 1 - Math.abs(t.dx) / 320));
    });
    var end = function () {
      if (!on) return;
      on = false;
      var a = last[0], b = last[last.length - 1], k = root.getBoundingClientRect().width / root.offsetWidth || 1;
      t.v = b && a && b[1] > a[1] ? (b[0] - a[0]) / k / (b[1] - a[1]) : 0;
      el.style.opacity = '';
      if (Math.abs(t.dx) > 80 || Math.abs(t.v) > 0.6) { dismiss(t, (Math.abs(t.v) > 0.6 ? t.v : t.dx) > 0 ? 1 : -1); return; }
      el.classList.remove('is-drag');
      el.style.setProperty('--x', '0px');
      t.dx = 0;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  function setOpen(v) {
    if (open === v) return;
    open = v;
    paused = v;
    rg.classList.toggle('is-paused', v);
    toasts.forEach(function (t) {
      if (t.gone) return;
      if (v) { clearTimeout(t.tm); t.left = Math.max(500, t.left - (Date.now() - t.t0)); } else timer(t);
    });
    layout();
  }
  var leaveT = 0;
  rg.addEventListener('pointerenter', function () { clearTimeout(leaveT); setOpen(true); });
  rg.addEventListener('pointerleave', function () { clearTimeout(leaveT); leaveT = setTimeout(function () { if (!rg.contains(document.activeElement)) setOpen(false); }, 120); });
  rg.addEventListener('focusin', function () { setOpen(true); });
  rg.addEventListener('focusout', function (e) { if (!rg.contains(e.relatedTarget)) setOpen(false); });
  rg.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var el = e.target.closest('.u435-t'), t = toasts.filter(function (x) { return x.el === el; })[0];
    if (t && !t.gone) { e.preventDefault(); e.stopPropagation(); dismiss(t); }
  });
  tr.addEventListener('click', function () { make(true); });
  make(false);
})();
};
  /* ConfirmDialog · Lucian UX/UI Prompt #436 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#436 */
  R['436'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var q = function (s) { return root.querySelector(s); };
  var d = q('.u436-d'), ic = q('.u436-ic'), no = q('.u436-no'), ok = q('.u436-ok'), live = q('.u436-live');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T = { done: 'Deleted' };
  var uid = 'u436' + Math.random().toString(36).slice(2, 7);
  d.querySelector('h3').id = uid + 't'; d.querySelector('p').id = uid + 'p';
  d.setAttribute('aria-labelledby', uid + 't'); d.setAttribute('aria-describedby', uid + 'p');
  ic.innerHTML = '<svg viewBox="0 0 32 32"><defs><clipPath id="' + uid + 'c"><rect x="-10" y="-30" width="52" height="40.5"/></clipPath></defs>' +
    '<g clip-path="url(#' + uid + 'c)"><g class="doc"><path d="M12.5 -1.5h5l3 3v8h-8z"/><path d="M14.5 3.5h3.5M14.5 6h3.5" stroke-width="1.2"/></g></g>' +
    '<g class="lid"><path d="M5.5 9.5h21"/><path d="M12.5 9V7a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 19.5 7v2"/></g>' +
    '<g class="bd"><path d="M8 10.5l1.3 14.6a2.4 2.4 0 0 0 2.4 2.2h8.6a2.4 2.4 0 0 0 2.4-2.2L24 10.5"/><path d="M13.5 15v7.5M18.5 15v7.5"/></g></svg>';
  var busy = false, kb = false, timers = [];
  function later(fn, ms) { timers.push(setTimeout(function () { if (root.isConnected) fn(); }, ms)); }
  function lock(v) { [ok, no].forEach(function (b) { if (v) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }); }
  function closeThenReturn() {
    root.classList.add('is-gone');
    later(function () {
      root.classList.remove('is-gone', 'is-del');
      root.classList.add('is-pre');
      void d.offsetWidth;
      root.classList.remove('is-pre');
      busy = false;
      lock(false);
      if (kb) no.focus({ preventScroll: true });
    }, rm ? 300 : 900);
  }
  function cancel(fromKey) {
    if (busy) return;
    busy = true; kb = !!fromKey || d.contains(document.activeElement);
    lock(true);
    closeThenReturn();
  }
  no.addEventListener('click', function (e) { cancel(e.detail === 0); });
  ok.addEventListener('click', function (e) {
    if (busy) return;
    busy = true; kb = e.detail === 0 || d.contains(document.activeElement);
    lock(true);
    root.classList.add('is-del');
    later(function () { live.textContent = T.done; closeThenReturn(); }, rm ? 200 : 1350);
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !busy && !root.classList.contains('is-gone')) { e.preventDefault(); e.stopPropagation(); cancel(true); return; }
    if (e.key === 'Tab' && d.contains(document.activeElement)) {
      var a = document.activeElement;
      if (e.shiftKey && a === no) { e.preventDefault(); ok.focus({ preventScroll: true }); }
      else if (!e.shiftKey && a === ok) { e.preventDefault(); no.focus({ preventScroll: true }); }
    }
  });
})();
};
  /* Tooltip · Lucian UX/UI Prompt #437 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#437 */
  R['437'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var btns = root.querySelectorAll('.u437-b'), tip = root.querySelector('.u437-tip'), tl = root.querySelector('.u437-tl'), kb = root.querySelector('.u437-tip kbd');
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var TIPS = [['Bold', 'B'], ['Italic', 'I'], ['Link', 'K']];
  var uid = 'u437' + Math.random().toString(36).slice(2, 7);
  tip.id = uid;
  btns.forEach(function (b, i) { b.setAttribute('aria-label', TIPS[i][0]); b.setAttribute('aria-keyshortcuts', (mac ? 'Meta+' : 'Control+') + TIPS[i][1]); });
  var cur = null, openT = 0, closeT = 0, lastClose = 0, muted = null;
  function place(b) {
    var rr = root.getBoundingClientRect(), br = b.getBoundingClientRect(), k = rr.width / root.offsetWidth || 1;
    var cx = (br.left - rr.left + br.width / 2) / k, top = (br.top - rr.top) / k;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var x = Math.max(8, Math.min(root.offsetWidth - 8 - w, cx - w / 2));
    tip.style.setProperty('--x', x.toFixed(1) + 'px');
    tip.style.setProperty('--y', (top - h - 10).toFixed(1) + 'px');
    tip.style.setProperty('--ax', (cx - x).toFixed(1) + 'px');
  }
  function show(b, glide) {
    var t = TIPS[Array.prototype.indexOf.call(btns, b)];
    tl.textContent = t[0];
    kb.innerHTML = '<span>' + (mac ? '⌘' : 'Ctrl') + '</span><span>' + t[1] + '</span>';
    tip.classList.toggle('is-glide', !!glide);
    place(b);
    if (cur) { cur.removeAttribute('aria-describedby'); cur.classList.remove('is-on'); }
    cur = b;
    b.setAttribute('aria-describedby', tip.id);
    b.classList.add('is-on');
    tip.classList.add('is-on');
  }
  function hide() {
    clearTimeout(openT);
    if (!cur) return;
    cur.removeAttribute('aria-describedby'); cur.classList.remove('is-on');
    cur = null;
    tip.classList.remove('is-on');
    lastClose = Date.now();
  }
  function want(b) {
    if (b === muted) return;
    clearTimeout(closeT); clearTimeout(openT);
    if (cur === b) return;
    if (cur || Date.now() - lastClose < 300) show(b, !!cur);
    else openT = setTimeout(function () { if (root.isConnected) show(b, false); }, 400);
  }
  function unwant(b) {
    if (muted === b) muted = null;
    clearTimeout(openT); clearTimeout(closeT);
    closeT = setTimeout(hide, 100);
  }
  btns.forEach(function (b) {
    b.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') want(b); });
    b.addEventListener('pointerleave', function () { unwant(b); });
    b.addEventListener('focus', function () { if (b.matches(':focus-visible')) want(b); });
    b.addEventListener('blur', function () { unwant(b); });
    b.addEventListener('pointerdown', function () { muted = b; hide(); });
    b.addEventListener('click', function () { if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); });
  });
  setTimeout(function () { if (root.isConnected && !cur) show(btns[0], false); }, 300);
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && cur) { e.preventDefault(); e.stopPropagation(); muted = cur; hide(); }
  });
})();
};
  /* Skeleton · Lucian UX/UI Prompt #439 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#439 */
  R['439'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var card = root.querySelector('.u439-c'), rl = root.querySelector('.u439-rl'), live = root.querySelector('.u439-live');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var T = { loading: 'Loading', done: 'Loaded' };
  var timer = 0;
  function load() {
    clearTimeout(timer);
    root.classList.add('is-loading');
    card.setAttribute('aria-busy', 'true');
    live.textContent = T.loading;
    timer = setTimeout(function () {
      if (!root.isConnected) return;
      root.classList.remove('is-loading');
      card.setAttribute('aria-busy', 'false');
      live.textContent = T.done;
    }, rm ? 500 : 1500);
  }
  rl.addEventListener('click', load);
  load();
})();
};
  /* EmptyState · Lucian UX/UI Prompt #440 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#440 */
  R['440'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var hs = root.querySelectorAll('.u440-h b'), go = root.querySelector('.u440-go'), live = root.querySelector('.u440-live');
  var T = { empty: 'No projects yet', done: 'Your first project is here', create: 'Create first project', open: 'Create another' };
  var PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  hs[0].textContent = T.empty; hs[1].textContent = T.done;
  var done = false;
  function sync() {
    root.classList.toggle('is-done', done);
    hs[0].setAttribute('aria-hidden', done ? 'true' : 'false'); hs[1].setAttribute('aria-hidden', done ? 'false' : 'true');
    go.innerHTML = PLUS + '<span>' + (done ? T.open : T.create) + '</span>';
  }
  go.addEventListener('click', function () {
    if (done) { root.classList.remove('is-done'); void root.offsetWidth; }
    done = true;
    sync();
    live.textContent = T.done;
  });
  sync();
})();
};
  /* Sidebar · Lucian UX/UI Prompt #417 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#417 */
  R['417'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var pl = root.querySelector('.u417-pl'), tg = root.querySelector('.u417-tg'), sb = root.querySelector('.u417-sb');
  var its = Array.prototype.slice.call(root.querySelectorAll('.u417-it'));
  var uid = 'u417-' + Math.random().toString(36).slice(2, 7);
  var rail = false, act = its[0];
  sb.id = uid + '-sb'; tg.setAttribute('aria-controls', sb.id);
  function slide() { pl.style.setProperty('--py', act.parentNode.offsetTop + 'px'); }
  its.forEach(function (a, i) {
    a.setAttribute('title', a.querySelector('.u417-lb').textContent);
    a.addEventListener('click', function (e) {
      e.preventDefault();
      act.removeAttribute('aria-current');
      act = a; a.setAttribute('aria-current', 'page');
      slide();
    });
    a.addEventListener('keydown', function (e) {
      var to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : null;
      if (to === null || !its[to]) return;
      e.preventDefault(); its[to].focus();
    });
  });
  tg.addEventListener('click', function () {
    rail = !rail;
    root.classList.toggle('is-rail', rail);
    tg.setAttribute('aria-expanded', String(!rail));
    tg.setAttribute('aria-label', rail ? 'Expand sidebar' : 'Collapse sidebar');
  });
  pl.style.transition = 'none'; slide(); void pl.offsetWidth; pl.style.transition = '';
})();
};
  /* BottomTabBar · Lucian UX/UI Prompt #041 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#041 */
  R['041'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var tabs = Array.prototype.slice.call(root.querySelectorAll('.u041-tab'));
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var x = 0, v = 0, target = 0, raf = 0;
  function center(t) { return t.parentNode.offsetLeft + t.offsetWidth / 2; }
  function step() {
    var a = (target - x) * 0.16 - v * 0.42;
    v += a; x += v;
    root.style.setProperty('--x', x.toFixed(2) + 'px');
    if (Math.abs(target - x) > 0.3 || Math.abs(v) > 0.3) raf = requestAnimationFrame(step);
    else { x = target; v = 0; root.style.setProperty('--x', x + 'px'); raf = 0; }
  }
  function select(i, focus) {
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    if (focus) tabs[i].focus();
    target = center(tabs[i]);
    if (rm) { x = target; root.style.setProperty('--x', x + 'px'); return; }
    if (!raf) raf = requestAnimationFrame(step);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(i); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); select((i + d + tabs.length) % tabs.length, true); }
    });
  });
  x = target = center(tabs[0]);
  root.style.setProperty('--x', x + 'px');
  select(0);
})();
};
  /* Pagination · Lucian UX/UI Prompt #449 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#449 */
  R['449'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var T = { page: function (n) { return 'Page ' + n; } };
  var TOTAL = 20, cur = 1;
  var sl = root.querySelector('.u449-sl'), pill = root.querySelector('.u449-pill'), pv = root.querySelector('.u449-pv'), nx = root.querySelector('.u449-nx'), live = root.querySelector('.u449-live');
  var slots = [];
  for (var k = 0; k < 7; k++) { var b = document.createElement('button'); b.type = 'button'; b.className = 'u449-n'; b.innerHTML = '<span></span>'; sl.appendChild(b); slots.push(b); }
  function win(c) {
    if (c <= 4) return [1, 2, 3, 4, 5, '', TOTAL];
    if (c >= TOTAL - 3) return [1, '', TOTAL - 4, TOTAL - 3, TOTAL - 2, TOTAL - 1, TOTAL];
    return [1, '', c - 1, c, c + 1, '', TOTAL];
  }
  function render(back) {
    win(cur).forEach(function (v, k) {
      var b = slots[k], old = b.getAttribute('data-v');
      b.classList.toggle('is-dots', v === '');
      if (v === '') { b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1; b.removeAttribute('aria-label'); }
      else { b.removeAttribute('aria-hidden'); b.tabIndex = 0; b.setAttribute('aria-label', T.page(v)); }
      if (v === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      if (old === String(v)) return;
      b.setAttribute('data-v', v);
      var txt = v === '' ? '…' : String(v);
      if (old === null) { b.firstChild.textContent = txt; return; }
      b.querySelectorAll('.is-out').forEach(function (s) { s.remove(); });
      var o = b.querySelector('span'), s = document.createElement('span');
      s.textContent = txt; s.className = 'is-in';
      b.classList.toggle('is-back', !!back);
      o.className = 'is-out'; b.appendChild(s);
      setTimeout(function () { if (o.isConnected) o.remove(); }, 320);
    });
    var at = win(cur).indexOf(cur);
    pill.style.setProperty('--x', (at * 34) + 'px');
    pv.disabled = cur === 1; nx.disabled = cur === TOTAL;
  }
  function go(n) {
    n = Math.max(1, Math.min(TOTAL, n));
    if (n === cur) return;
    var back = n < cur; cur = n;
    pill.classList.remove('is-sq'); void pill.offsetWidth; pill.classList.add('is-sq');
    render(back);
    live.textContent = T.page(cur);
  }
  slots.forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-v'); if (v) go(+v); }); });
  pv.addEventListener('click', function () { go(cur - 1); });
  nx.addEventListener('click', function () { go(cur + 1); });
  render(false);
})();
};
  /* Breadcrumb · Lucian UX/UI Prompt #415 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#415 */
  R['415'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var ol = root.querySelector('.u415-ol');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SEP = '<span class="u415-sep" aria-hidden="true"><svg viewBox="0 0 10 10"><path d="M3.8 2 6.8 5l-3 3"/></svg></span>';
  var HOME = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7 8 2.5 13.5 7v6.5H9.8V10H6.2v3.5H2.5z"/></svg>';
  var PATH = [null, 'Teams', 'Marketing', '2026', 'Launch event'];
  var cur = 4, open = false;
  var lis = PATH.map(function (name, i) {
    var li = document.createElement('li');
    li.className = 'u415-li';
    li.innerHTML = '<span><span class="u415-in">' + (i ? SEP : '') + '</span></span>';
    var inn = li.querySelector('.u415-in');
    if (i === 0) inn.insertAdjacentHTML('beforeend', '<a class="u415-a hm" href="#" aria-label="Home">' + HOME + '</a>');
    else { var a = document.createElement('a'); a.className = 'u415-a'; a.href = '#'; a.textContent = name; inn.appendChild(a); var c = document.createElement('span'); c.className = 'u415-cur'; c.setAttribute('aria-current', 'page'); c.textContent = name; c.hidden = true; inn.appendChild(c); }
    var link = inn.querySelector('a');
    link.addEventListener('click', function (e) { e.preventDefault(); go(i); });
    ol.appendChild(li);
    return li;
  });
  var moreLi = document.createElement('li');
  moreLi.className = 'u415-li';
  moreLi.innerHTML = '<span><span class="u415-in">' + SEP + '<button class="u415-more" type="button" aria-label="Show 2 hidden steps" aria-expanded="false">…</button></span></span>';
  ol.insertBefore(moreLi, lis[1]);
  var more = moreLi.querySelector('button');
  function shut(li, v) { li.classList.toggle('is-shut', v); li.inert = v; }
  function draw() {
    lis.forEach(function (li, i) {
      var hide = i > cur || (!open && cur >= 4 && (i === 1 || i === 2));
      shut(li, hide);
      if (i) { li.querySelector('a').hidden = i === cur; li.querySelector('.u415-cur').hidden = i !== cur; }
    });
    shut(moreLi, open || cur < 4);
    more.setAttribute('aria-expanded', String(open));
  }
  more.addEventListener('click', function () {
    open = true; draw();
    var a = lis[1].querySelector('a'); a.focus({ preventScroll: true });
  });
  function go(i) {
    if (i === cur) return;
    cur = i; draw();
    var c = i ? lis[i].querySelector('.u415-cur') : null;
    if (!c) lis[0].querySelector('a').focus({ preventScroll: true });
  }
  lis.forEach(function (li) { li.style.transition = 'none'; });
  moreLi.style.transition = 'none';
  draw();
  void ol.offsetWidth;
  lis.forEach(function (li) { li.style.transition = ''; });
  moreLi.style.transition = '';
})();
};
  /* AccountMenu · Lucian UX/UI Prompt #408 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#408 */
  R['408'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var av = root.querySelector('.u408-av'), m = root.querySelector('.u408-m'), w = root.querySelector('.u408-w');
  var its = [].slice.call(root.querySelectorAll('.u408-it'));
  var uid = 'u408' + Math.random().toString(36).slice(2, 7);
  m.id = uid; av.setAttribute('aria-controls', uid);
  function isOpen() { return root.classList.contains('is-open'); }
  function open(focusAt) {
    root.classList.add('is-open'); av.setAttribute('aria-expanded', 'true');
    if (focusAt != null) its[(focusAt + its.length) % its.length].focus({ preventScroll: true });
  }
  function close(back) {
    if (!isOpen()) return;
    root.classList.remove('is-open'); av.setAttribute('aria-expanded', 'false');
    if (back) av.focus({ preventScroll: true });
  }
  av.addEventListener('click', function () { if (isOpen()) close(); else open(); });
  av.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(e.key === 'ArrowDown' ? 0 : -1); }
    else if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(); }
  });
  m.addEventListener('keydown', function (e) {
    var i = its.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); its[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); its[its.length - 1].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'Tab') close();
  });
  its.forEach(function (it) { it.addEventListener('click', function () { close(true); }); });
  function outside(e) {
    if (!root.isConnected) { document.removeEventListener('pointerdown', outside, true); return; }
    if (isOpen() && !w.contains(e.target)) close();
  }
  document.addEventListener('pointerdown', outside, true);
})();
};
  /* Stats · Lucian UX/UI Prompt #426 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#426 */
  R['426'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var cells = Array.prototype.slice.call(root.querySelectorAll('.u426-c'));
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DIG = '01234567890123456789'.split('').map(function (d) { return '<b>' + d + '</b>'; }).join('');
  var stats = cells.map(function (li) {
    var v = li.getAttribute('data-v'), n = li.querySelector('.u426-n'), cols = [], k = 0;
    li.setAttribute('aria-label', v + ' ' + li.querySelector('small').textContent);
    n.setAttribute('aria-hidden', 'true');
    v.split('').forEach(function (ch) {
      if (/\d/.test(ch)) {
        var c = document.createElement('span');
        c.className = 'u426-col';
        c.innerHTML = '<span>' + DIG + '</span>';
        c.firstChild.style.setProperty('--k', k++);
        c.firstChild.setAttribute('data-d', ch);
        n.appendChild(c); cols.push(c.firstChild);
      } else {
        var i = document.createElement('i');
        i.textContent = ch;
        if (ch === '★') i.className = 'st';
        n.appendChild(i);
      }
    });
    return cols;
  });
  function roll(cols, from) {
    cols.forEach(function (c) {
      var d = +c.getAttribute('data-d');
      c.style.transition = 'none';
      c.style.setProperty('--d', from === null ? d : from);
    });
    void root.offsetWidth;
    cols.forEach(function (c) { c.style.transition = ''; c.style.setProperty('--d', +c.getAttribute('data-d') + 10); });
  }
  var shown = false;
  function reveal() {
    if (shown) return; shown = true;
    if (rm) { stats.forEach(function (cols) { cols.forEach(function (c) { c.style.setProperty('--d', +c.getAttribute('data-d') + 10); }); }); return; }
    stats.forEach(function (cols) { roll(cols, 0); });
  }
  cells.forEach(function (li, i) {
    var busy = 0;
    li.addEventListener('pointerenter', function () {
      if (!shown || rm || Date.now() - busy < 900) return;
      busy = Date.now(); roll(stats[i], null);
    });
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { reveal(); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(root);
  } else reveal();
})();
};
  /* LiveMetric · Lucian UX/UI Prompt #098 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#098 */
  R['098'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var uid = 'u098' + Math.random().toString(36).slice(2, 7);
  var num = root.querySelector('.u098-num'), tt = root.querySelector('.u098-tt'), pp = root.querySelector('.u098-pp'), bd = root.querySelector('.u098-bd'), bdv = bd.querySelector('b');
  var g = root.querySelector('.u098-g'), ln = root.querySelector('.u098-ln'), ar = root.querySelector('.u098-ar'), hd = root.querySelector('.u098-hd'), tabs = root.querySelector('.u098-tabs');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelector('.u098-gd').id = uid; ar.setAttribute('fill', 'url(#' + uid + ')');
  var PLAY = '<path d="M3.5 2.2v9.6L11.6 7z"/>', PAUSE = '<rect x="3" y="2.5" width="3" height="9" rx="1"/><rect x="8" y="2.5" width="3" height="9" rx="1"/>';
  var N = 24, W = 340, H = 128, STEP = (W - 16) / (N - 1);
  function walk(seed, a, vol, n) { var s = seed, v = a, out = []; for (var i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; v += (s / 233280 - 0.48) * vol; out.push(v); } return out; }
  var M = [
    { name: 'Visitors', title: 'Live visitors', v: walk(3, 12400, 90, N), vol: 70, fmt: function (v) { return Math.round(v).toLocaleString('vi-VN'); }, tail: '', base: 12090 },
    { name: 'Conversion', title: 'Live conversion rate', v: walk(8, 3.6, 0.05, N), vol: 0.04, fmt: function (v) { return v.toFixed(2); }, tail: '%', base: 3.71 },
    { name: 'Revenue', title: 'Revenue today', v: walk(5, 8200, 40, N), vol: 30, fmt: function (v) { return (v / 100).toFixed(2); }, tail: 'M', head: '₫', base: 7930 }
  ];
  var k = 0, ys = null, paused = false, seen = true, timer = 0, busy = false, tw = 0, shown = '';
  var tb = M.map(function (m, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'u098-tb'; b.setAttribute('aria-pressed', String(i === 0));
    b.innerHTML = '<small></small><b></b><em></em>';
    b.querySelector('small').textContent = m.name;
    b.addEventListener('click', function () { if (i !== k) pick(i); });
    tabs.appendChild(b);
    return b;
  });
  function last(m) { return m.v[m.v.length - 1]; }
  function text(m) { return (m.head || '') + m.fmt(last(m)) + m.tail; }
  function digits(str, fresh) {
    var cols = num.querySelectorAll('.u098-col');
    var same = !fresh && shown.replace(/\d/g, '0') === str.replace(/\d/g, '0');
    if (!same) {
      num.innerHTML = '';
      str.split('').forEach(function (ch, i) {
        var s = document.createElement('span');
        if (/\d/.test(ch)) {
          s.className = 'u098-col'; s.style.setProperty('--d', 0); s.style.setProperty('--i', i);
          s.innerHTML = '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';
        } else { s.className = 'u098-sym' + (ch === 'M' || ch === '%' ? ' sm' : ''); s.textContent = ch; }
        num.appendChild(s);
      });
      void num.offsetWidth;
      cols = num.querySelectorAll('.u098-col');
    }
    var j = 0;
    str.split('').forEach(function (ch) { if (/\d/.test(ch)) cols[j++].style.setProperty('--d', ch); });
    shown = str;
    num.setAttribute('aria-label', M[k].title + ' ' + str);
  }
  function domain(v) { var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), p = (mx - mn) * 0.35 || 1; return [mn - p, mx + p]; }
  var dom = domain(M[0].v);
  function Y(v) { return 8 + (1 - (v - dom[0]) / (dom[1] - dom[0])) * (H - 16); }
  function path(y) { return y.map(function (v, i) { return (i ? 'L' : 'M') + (i * STEP).toFixed(1) + ' ' + v.toFixed(1); }).join(''); }
  function paint(y) {
    var p = path(y), n = y.length - 1;
    ln.setAttribute('d', p); ar.setAttribute('d', p + 'L' + (n * STEP).toFixed(1) + ' ' + (H + 4) + 'L0 ' + (H + 4) + 'Z');
    hd.setAttribute('cx', (n * STEP).toFixed(1)); hd.setAttribute('cy', y[n].toFixed(1));
  }
  function badge(m) {
    var r = (last(m) - m.base) / m.base, up = r >= 0;
    bd.classList.toggle('dn', !up); bd.style.setProperty('--c', up ? 'var(--ux-mint)' : 'var(--ux-danger)');
    bdv.textContent = Math.abs(r * 100).toFixed(1) + '%';
    tb.forEach(function (b, i) {
      var mm = M[i], rr = (last(mm) - mm.base) / mm.base;
      b.querySelector('b').textContent = text(mm);
      var em = b.querySelector('em'); em.textContent = (rr >= 0 ? '+' : '−') + Math.abs(rr * 100).toFixed(1) + '%'; em.classList.toggle('dn', rr < 0);
    });
  }
  function tick() {
    timer = 0;
    if (!root.isConnected) return;
    if (paused || !seen || busy) return schedule();
    var m = M[k], prev = last(m), mid = (dom[0] + dom[1]) / 2;
    var nv = Math.max(dom[0] + (dom[1] - dom[0]) * 0.12, Math.min(dom[1] - (dom[1] - dom[0]) * 0.12, prev + (Math.random() - 0.5) * m.vol * 2 + (mid - prev) * 0.15));
    M.forEach(function (mm, i) { if (i !== k) { mm.v.push(last(mm) + (Math.random() - 0.5) * mm.vol); mm.v.shift(); } });
    m.v.push(nv);
    ys = ys.concat([Y(nv)]);
    paint(ys);
    digits(text(m)); badge(m);
    if (rm) { m.v.shift(); ys.shift(); paint(ys); return schedule(); }
    busy = true;
    var t0 = performance.now();
    (function f(n) {
      if (!root.isConnected) return;
      var t = Math.min(1, (n - t0) / 700), e = 1 - Math.pow(1 - t, 3);
      g.setAttribute('transform', 'translate(' + (-STEP * e).toFixed(2) + ' 0)');
      if (t < 1) return requestAnimationFrame(f);
      m.v.shift(); ys.shift(); g.removeAttribute('transform'); paint(ys); busy = false;
    })(t0);
    schedule();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(tick, 2400); }
  function pick(i) {
    k = i;
    tb.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); });
    tt.textContent = M[i].title;
    dom = domain(M[i].v);
    var to = M[i].v.map(Y), from = ys.slice(0, to.length), t0 = performance.now();
    cancelAnimationFrame(tw);
    (function f(n) {
      if (!root.isConnected) return;
      var t = rm ? 1 : Math.min(1, (n - t0) / 600), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      ys = from.map(function (y, j) { return y + (to[j] - y) * e; }); paint(ys);
      if (t < 1) tw = requestAnimationFrame(f);
    })(t0);
    digits(text(M[i]), true); badge(M[i]);
    schedule();
  }
  pp.addEventListener('click', function () {
    paused = !paused;
    root.classList.toggle('paused', paused);
    pp.setAttribute('aria-pressed', String(paused));
    pp.setAttribute('aria-label', paused ? 'Resume live updates' : 'Pause live updates');
    pp.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true">' + (paused ? PLAY : PAUSE) + '</svg>';
  });
  pp.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true">' + PAUSE + '</svg>';
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (!root.isConnected) return io.disconnect(); seen = es[0].isIntersecting; });
    io.observe(root);
  }
  ys = M[0].v.map(Y); paint(ys);
  digits(text(M[0]), !rm); badge(M[0]);
  schedule();
})();
};
  /* BarChart · Lucian UX/UI Prompt #095 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#095 */
  R['095'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var lab = root.querySelector('.u095-lab'), big = root.querySelector('.u095-v b'), dl = root.querySelector('.u095-dl'), segs = root.querySelectorAll('.u095-seg button');
  var grid = root.querySelector('.u095-grid'), bars = root.querySelector('.u095-bars'), avg = root.querySelector('.u095-avg'), tip = root.querySelector('.u095-tip'), ch = root.querySelector('.u095-ch');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = [
    { t: 'This week', p: 'vs last week', d: 0.12, l: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], f: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Today'], v: [32, 45, 38, 52, 61, 74, 58] },
    { t: 'October', p: 'vs last month', d: 0.08, l: ['W1', 'W2', 'W3', 'W4', 'W5'], f: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'This week'], v: [210, 245, 198, 276, 302] },
    { t: 'This year', p: 'vs last year', d: -0.04, l: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], f: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], v: [1200, 1420, 1080, 1610, 1830, 1700, 2120, 2380, 2210, 2640, 2290, 3100] }
  ];
  var B = [];
  for (var i = 0; i < 12; i++) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'u095-b off'; b.tabIndex = -1;
    b.innerHTML = '<i></i><em></em>';
    bars.appendChild(b); B.push(b);
  }
  var G = [0, 1, 2, 3].map(function (k) { var g = document.createElement('div'); g.className = 'u095-gl'; g.style.bottom = (k / 3 * 100).toFixed(3) + '%'; g.innerHTML = '<span></span>'; grid.appendChild(g); return g; });
  var set = 0, act = -1, pin = -1, shown = 0, tw = 0;
  function fmt(v) { return v < 100 ? '₫' + Math.round(v * 10) + 'K' : '₫' + (v / 100).toFixed(v < 1000 ? 2 : 1) + 'M'; }
  function axis(v) { return !v ? '0' : v < 100 ? Math.round(v * 10) + 'K' : +(v / 100).toFixed(1) + 'M'; }
  function nice(m) { var p = Math.pow(10, Math.floor(Math.log10(m / 3))), s = [1, 2, 2.5, 5, 10].map(function (k) { return k * p; }).filter(function (k) { return k * 3 >= m; })[0]; return s * 3; }
  function roll(to) {
    cancelAnimationFrame(tw);
    var from = shown, t0 = performance.now(), dur = rm ? 1 : 420;
    (function f(n) {
      if (!root.isConnected) return;
      var k = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      shown = from + (to - from) * e; big.textContent = fmt(shown);
      if (k < 1) tw = requestAnimationFrame(f);
    })(t0);
  }
  function pct(a, b) { var r = (a - b) / b; return (r >= 0 ? '+' : '−') + Math.abs(Math.round(r * 100)) + '%'; }
  function header() {
    var d = D[set], idx = act >= 0 ? act : pin;
    if (idx >= 0) {
      lab.textContent = d.f[idx];
      roll(d.v[idx]);
      dl.textContent = idx ? pct(d.v[idx], d.v[idx - 1]) + ' vs previous' : '';
      dl.classList.toggle('dn', idx > 0 && d.v[idx] < d.v[idx - 1]);
    } else {
      var sum = d.v.reduce(function (a, b) { return a + b; }, 0);
      lab.textContent = d.t; roll(sum);
      dl.textContent = (d.d >= 0 ? '+' : '−') + Math.abs(Math.round(d.d * 100)) + '% ' + d.p;
      dl.classList.toggle('dn', d.d < 0);
    }
  }
  function draw(k, first) {
    set = k; act = -1; pin = -1;
    var d = D[k], n = d.v.length, max = nice(Math.max.apply(null, d.v)), mean = d.v.reduce(function (a, b) { return a + b; }, 0) / n;
    segs.forEach(function (s, j) { s.setAttribute('aria-pressed', String(j === k)); });
    root.querySelector('.u095-seg').style.setProperty('--k', k);
    B.forEach(function (b, j) {
      var on = j < n;
      b.classList.toggle('off', !on); b.classList.remove('on', 'pin');
      b.classList.toggle('last', j === n - 1);
      b.style.setProperty('--d', j);
      b.style.setProperty('--pad', n > 8 ? '2.5px' : '5px');
      if (on) {
        b.querySelector('em').textContent = d.l[j];
        b.setAttribute('aria-label', d.f[j] + ' ' + fmt(d.v[j]));
        b.style.setProperty('--h', first ? 0 : (d.v[j] / max).toFixed(3));
      } else b.style.setProperty('--h', 0);
      b.tabIndex = on && j === n - 1 ? 0 : -1;
    });
    if (first) requestAnimationFrame(function () { requestAnimationFrame(function () { B.forEach(function (b, j) { if (j < n) b.style.setProperty('--h', (d.v[j] / max).toFixed(3)); }); }); });
    G.forEach(function (g, j) { g.firstChild.textContent = axis(max * j / 3); g.firstChild.style.opacity = Math.abs(j / 3 - mean / max) < 0.07 ? 0 : 1; });
    avg.style.setProperty('--a', (mean / max).toFixed(3));
    avg.firstChild.textContent = 'Avg';
    root.classList.remove('has');
    header();
  }
  function show(j) {
    act = j;
    B.forEach(function (b, k) { b.classList.toggle('on', k === j || (j < 0 && k === pin)); });
    var idx = j >= 0 ? j : pin;
    root.classList.toggle('has', idx >= 0);
    if (idx >= 0) {
      var d = D[set], b = B[idx], i = b.querySelector('i');
      tip.firstChild.textContent = fmt(d.v[idx]);
      var sm = tip.querySelector('small');
      sm.textContent = idx ? pct(d.v[idx], d.v[idx - 1]) : '';
      sm.classList.toggle('dn', idx > 0 && d.v[idx] < d.v[idx - 1]);
      var cw = ch.clientWidth, tw2 = tip.offsetWidth, cx = b.offsetLeft + b.offsetWidth / 2;
      var hh = parseFloat(b.style.getPropertyValue('--h')) * (ch.clientHeight - 26);
      tip.style.setProperty('--tx', Math.max(0, Math.min(cw - tw2, cx - tw2 / 2)).toFixed(1) + 'px');
      tip.style.setProperty('--ty', Math.max(-6, ch.clientHeight - 26 - hh - 36).toFixed(1) + 'px');
    }
    header();
  }
  function idxAt(x) {
    var n = D[set].v.length, best = 0;
    for (var j = 0; j < n; j++) { var r = B[j].getBoundingClientRect(); if (x >= r.left) best = j; }
    return best;
  }
  bars.addEventListener('pointermove', function (e) { show(idxAt(e.clientX)); });
  bars.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') { bars.setPointerCapture(e.pointerId); show(idxAt(e.clientX)); } });
  bars.addEventListener('pointerleave', function () { show(-1); });
  bars.addEventListener('click', function (e) {
    var b = e.target.closest('.u095-b'); if (!b) return;
    var j = B.indexOf(b);
    pin = pin === j ? -1 : j;
    B.forEach(function (x, k) { x.classList.toggle('pin', k === pin); });
    show(j);
  });
  bars.addEventListener('keydown', function (e) {
    var n = D[set].v.length, j = B.indexOf(document.activeElement);
    var to = e.key === 'ArrowRight' ? j + 1 : e.key === 'ArrowLeft' ? j - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (to === null) return;
    e.preventDefault();
    to = Math.max(0, Math.min(n - 1, to));
    B.forEach(function (b, k) { b.tabIndex = k === to ? 0 : -1; });
    B[to].focus(); show(to);
  });
  bars.addEventListener('focusin', function (e) { var j = B.indexOf(e.target); if (j >= 0) show(j); });
  bars.addEventListener('focusout', function (e) { if (!bars.contains(e.relatedTarget)) show(-1); });
  segs.forEach(function (s, k) { s.addEventListener('click', function () { if (k !== set) draw(k); }); });
  draw(0, !rm);
})();
};
  /* LineChart · Lucian UX/UI Prompt #096 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#096 */
  R['096'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var uid = 'u096' + Math.random().toString(36).slice(2, 7);
  var q = function (s) { return root.querySelector(s); };
  var price = q('.u096-p'), dB = q('.u096-d b'), dS = q('.u096-d span'), ch = q('.u096-ch'), tag = q('.u096-tag');
  var base = q('.u096-base'), line = q('.u096-line'), area = q('.u096-area'), ref = q('.u096-ref'), cur = q('.u096-cur'), dot = q('.u096-dot'), ring = q('.u096-ring'), ev = q('.u096-ev');
  var rect = q('.u096-cp rect'), rg = q('.u096-rg'), btns = rg.querySelectorAll('button');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  q('.u096-gd').id = uid + 'g'; q('.u096-cp').id = uid + 'c';
  area.setAttribute('fill', 'url(#' + uid + 'g)');
  q('.u096-clip').setAttribute('clip-path', 'url(#' + uid + 'c)');
  var N = 61, W = 340, H = 236, PT = 34, PB = 14;
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function series(seed, a, b, vol) {
    var r = rnd(seed), w = [0];
    for (var i = 1; i < N; i++) w.push(w[i - 1] + (r() - 0.5) * vol);
    return w.map(function (v, i) { var t = i / (N - 1); return Math.round(a + (b - a) * t + v - w[N - 1] * t); });
  }
  var R = [
    { v: series(7, 52300, 53540, 420), lab: function (i) { var m = 9 * 60 + Math.round(i * 6.5); return (Math.floor(m / 60) % 12 || 12) + ':' + ('0' + m % 60).slice(-2) + (m < 720 ? ' AM' : ' PM'); }, now: 'Today', ev: [20, 'Volume spike'] },
    { v: series(3, 50100, 53540, 700), lab: function (i) { var d = 6 + Math.floor(i / 12.2); return 'Oct ' + d; }, now: 'Past week', ev: [36, 'Product launch'] },
    { v: series(11, 57900, 53540, 1100), lab: function (i) { var d = 10 + Math.floor(i / 2); return d > 30 ? 'Oct ' + (d - 30) : 'Sep ' + d; }, now: 'Past month', ev: [38, 'Earnings'] },
    { v: series(5, 38200, 53540, 2600), lab: function (i) { var m = 10 + Math.floor(i / 5); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][(m - 1) % 12] + (m > 12 ? ' 2026' : ' 2025'); }, now: 'Past year', ev: [44, 'Stock split'] }
  ];
  var k = 0, ys = null, at = N - 1, scrub = false, tw = 0, back = 0;
  function proj(v) { var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), pad = (mx - mn) * 0.12; return v.map(function (x) { return PT + (1 - (x - mn + pad) / (mx - mn + pad * 2)) * (H - PT - PB); }); }
  function X(i) { return i / (N - 1) * (W - 20); }
  function d(y) { return y.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + v.toFixed(1); }).join(''); }
  function value(i) { var v = R[k].v, a = Math.floor(i), b = Math.min(N - 1, a + 1); return v[a] + (v[b] - v[a]) * (i - a); }
  function yAt(i) { var a = Math.floor(i), b = Math.min(N - 1, a + 1); return ys[a] + (ys[b] - ys[a]) * (i - a); }
  function paint() {
    var p = d(ys);
    base.setAttribute('d', p); line.setAttribute('d', p);
    area.setAttribute('d', p + 'L' + X(N - 1) + ' ' + H + 'L0 ' + H + 'Z');
    ref.setAttribute('y1', ys[0]); ref.setAttribute('y2', ys[0]);
    var e = R[k].ev[0]; ev.setAttribute('cx', X(e)); ev.setAttribute('cy', ys[e]);
    place();
  }
  function place() {
    var x = X(at), y = yAt(at), r = R[k], v = Math.round(value(at)), d0 = v - r.v[0];
    rect.setAttribute('width', x.toFixed(1));
    cur.setAttribute('x1', x); cur.setAttribute('x2', x);
    dot.setAttribute('cx', x); dot.setAttribute('cy', y); ring.setAttribute('cx', x); ring.setAttribute('cy', y);
    root.classList.toggle('dn', d0 < 0);
    price.textContent = '₫' + v.toLocaleString('vi-VN');
    dB.textContent = (d0 >= 0 ? '+' : '−') + '₫' + Math.abs(d0).toLocaleString('vi-VN') + ' (' + (d0 >= 0 ? '+' : '−') + Math.abs(d0 / r.v[0] * 100).toFixed(2) + '%)';
    var near = Math.abs(at - r.ev[0]) <= 1.5;
    dS.textContent = scrub ? r.lab(Math.round(at)) : r.now;
    tag.textContent = near ? r.ev[1] + ' · ' + r.lab(r.ev[0]) : r.lab(Math.round(at));
    var cw = ch.clientWidth, tw2 = tag.offsetWidth, px = x / W * cw;
    tag.style.setProperty('--tx', Math.max(8, Math.min(cw - tw2 - 8, px - tw2 / 2)).toFixed(1) + 'px');
    ch.setAttribute('aria-valuemax', N - 1); ch.setAttribute('aria-valuenow', Math.round(at));
    ch.setAttribute('aria-valuetext', (scrub ? r.lab(Math.round(at)) : r.now) + ' ₫' + v.toLocaleString('vi-VN'));
  }
  function morph(to) {
    cancelAnimationFrame(tw);
    var from = ys ? ys.slice() : to.map(function () { return H - PB; }), t0 = performance.now(), dur = rm ? 1 : 650;
    (function f(n) {
      if (!root.isConnected) return;
      var t = Math.min(1, (n - t0) / dur), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      ys = from.map(function (y, i) { return y + (to[i] - y) * e; });
      paint();
      if (t < 1) tw = requestAnimationFrame(f);
    })(t0);
  }
  function goBack() {
    cancelAnimationFrame(back);
    var from = at, t0 = performance.now(), dur = rm ? 1 : 450;
    (function f(n) {
      if (!root.isConnected) return;
      var t = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      at = from + (N - 1 - from) * e; place();
      if (t < 1) back = requestAnimationFrame(f);
    })(t0);
  }
  function idx(e) { var r = ch.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, (e.clientX - r.left) / r.width * W / (W - 20) * (N - 1))); }
  function start(e) { cancelAnimationFrame(back); scrub = true; root.classList.add('scrub'); at = idx(e); place(); }
  function end() { if (!scrub) return; scrub = false; root.classList.remove('scrub'); goBack(); }
  var touching = false;
  ch.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; touching = true; ch.setPointerCapture(e.pointerId); start(e); });
  ch.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || touching) start(e); });
  ch.addEventListener('pointerup', function (e) { if (touching) { touching = false; end(); } });
  ch.addEventListener('pointercancel', function () { touching = false; end(); });
  ch.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') end(); });
  ch.addEventListener('keydown', function (e) {
    var s = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') return end();
    if (e.key === 'Home') s = -N; else if (e.key === 'End') s = N;
    if (s === undefined) return;
    e.preventDefault(); cancelAnimationFrame(back);
    scrub = true; root.classList.add('scrub');
    at = Math.max(0, Math.min(N - 1, Math.round(at) + s)); place();
  });
  ch.addEventListener('blur', end);
  btns.forEach(function (b, j) {
    b.addEventListener('click', function () {
      if (j === k) return;
      k = j; rg.style.setProperty('--k', j);
      btns.forEach(function (x, i) { x.setAttribute('aria-pressed', String(i === j)); });
      at = N - 1; morph(proj(R[k].v));
    });
  });
  morph(proj(R[0].v));
})();
};
  /* DonutChart · Lucian UX/UI Prompt #097 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#097 */
  R['097'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var svg = root.querySelector('svg'), center = root.querySelector('.u097-c'), cs = center.querySelector('small'), cb = center.querySelector('b'), cp = center.querySelector('span'), lg = root.querySelector('.u097-lg');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = [['Food', 482000, '#FF8A3D'], ['Shopping', 316000, '#FF6B8B'], ['Transit', 128000, '#3D8BFF'], ['Subscriptions', 89000, '#0EA5C6'], ['Other', 65000, '#22C3A6']];
  var R = 80, C = 2 * Math.PI * R, GAP = 3;
  var on = D.map(function () { return true; }), fr = D.map(function () { return 0; }), act = -1, tw = 0, shownTotal = 0, cnt = 0;
  var segs = D.map(function (d, i) {
    var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'u097-sg'); c.setAttribute('cx', 108); c.setAttribute('cy', 108); c.setAttribute('r', R);
    c.style.stroke = d[2];
    c.addEventListener('pointerenter', function () { focus(i); });
    c.addEventListener('click', function () { toggle(i); });
    svg.appendChild(c);
    return c;
  });
  var items = D.map(function (d, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'u097-it'; b.style.setProperty('--c', d[2]); b.setAttribute('aria-pressed', 'true');
    b.innerHTML = '<i aria-hidden="true"></i><span></span><small></small>';
    b.querySelector('span').textContent = d[0];
    b.querySelector('small').textContent = '₫' + Math.round(d[1] / 1000) + 'K';
    b.setAttribute('aria-label', d[0] + ' ₫' + d[1].toLocaleString('vi-VN') + ', included');
    b.addEventListener('pointerenter', function () { focus(i); });
    b.addEventListener('focus', function () { focus(i); });
    b.addEventListener('click', function () { toggle(i); });
    lg.appendChild(b);
    return b;
  });
  svg.addEventListener('pointerleave', function () { focus(-1); });
  lg.addEventListener('pointerleave', function () { if (!lg.contains(document.activeElement)) focus(-1); });
  lg.addEventListener('focusout', function (e) { if (!lg.contains(e.relatedTarget)) focus(-1); });
  function total() { return D.reduce(function (s, d, i) { return s + (on[i] ? d[1] : 0); }, 0); }
  function won(v) { return '₫' + Math.round(v).toLocaleString('vi-VN'); }
  function paint() {
    var acc = 0;
    segs.forEach(function (c, i) {
      var len = fr[i] * C, vis = Math.max(0, len - GAP);
      c.setAttribute('stroke-dasharray', vis.toFixed(2) + ' ' + C.toFixed(2));
      c.setAttribute('stroke-dashoffset', (-acc - GAP / 2).toFixed(2));
      var mid = (acc + len / 2) / C * Math.PI * 2;
      c.style.transform = i === act && on[i] ? 'translate(' + (Math.cos(mid) * 7).toFixed(2) + 'px,' + (Math.sin(mid) * 7).toFixed(2) + 'px)' : '';
      acc += len;
    });
  }
  function morph(stagger) {
    cancelAnimationFrame(tw);
    var t = total(), to = D.map(function (d, i) { return on[i] ? d[1] / t : 0; }), from = fr.slice(), t0 = performance.now(), dur = rm ? 1 : stagger ? 1100 : 600;
    (function f(n) {
      if (!root.isConnected) return;
      var k = Math.min(1, (n - t0) / dur);
      fr = from.map(function (v, i) {
        var kk = stagger ? Math.max(0, Math.min(1, (k - i * 0.1) / 0.6)) : k;
        var e = kk < .5 ? 4 * kk * kk * kk : 1 - Math.pow(-2 * kk + 2, 3) / 2;
        return v + (to[i] - v) * e;
      });
      paint();
      if (k < 1) tw = requestAnimationFrame(f);
    })(t0);
  }
  function rollTotal(to) {
    var from = shownTotal, t0 = performance.now(), dur = rm ? 1 : 600, my = ++cnt;
    (function f(n) {
      if (!root.isConnected || my !== cnt || act >= 0) return;
      var k = Math.min(1, (n - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      shownTotal = from + (to - from) * e; cb.textContent = won(shownTotal);
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }
  function label() {
    center.classList.remove('sw'); void center.offsetWidth; center.classList.add('sw');
    if (act >= 0 && on[act]) {
      cs.textContent = D[act][0]; cb.textContent = won(D[act][1]);
      cp.textContent = Math.round(D[act][1] / total() * 100) + '% of total';
    } else {
      var n = on.filter(Boolean).length;
      cs.textContent = n === D.length ? 'Total spent' : n + ' selected';
      cb.textContent = won(shownTotal); cp.textContent = n === D.length ? '−8% vs last month' : 'of ' + won(D.reduce(function (s, d) { return s + d[1]; }, 0)) + ' total';
      rollTotal(total());
    }
  }
  function focus(i) {
    if (i === act) return;
    act = i;
    root.classList.toggle('has', i >= 0 && on[i]);
    segs.forEach(function (c, k) { c.classList.toggle('on', k === i && on[k]); });
    items.forEach(function (b, k) { b.classList.toggle('on', k === i); });
    paint(); label();
  }
  function toggle(i) {
    if (on[i] && on.filter(Boolean).length === 1) { items[i].animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 300 }); return; }
    on[i] = !on[i];
    items[i].setAttribute('aria-pressed', String(on[i]));
    items[i].setAttribute('aria-label', D[i][0] + ' ₫' + D[i][1].toLocaleString('vi-VN') + ', ' + (on[i] ? 'included' : 'excluded'));
    morph(false);
    act = -2; focus(on[i] ? i : -1);
  }
  shownTotal = 0; label();
  morph(!rm);
})();
};
  /* StorageMeter · Lucian UX/UI Prompt #472 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#472 */
  R['472'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var bar = root.querySelector('.u472-bar'), segs = root.querySelectorAll('.u472-s'), keys = root.querySelectorAll('.u472-lg button');
  var si = root.querySelector('.u472-si'), dot = si.querySelector('i'), tl = root.querySelector('.u472-tl'), tv = root.querySelector('.u472-tv'), tp = root.querySelector('.u472-tp'), num = root.querySelector('.u472-n');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var USED = 96.4, cur = -1;
  function show(i) {
    if (i === cur) return;
    var was = cur;
    cur = i;
    segs.forEach(function (s, k) { s.classList.toggle('is-on', k === i); });
    keys.forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
    root.classList.toggle('is-hl', i >= 0);
    if (i < 0) return;
    var k = keys[i];
    dot.style.background = getComputedStyle(segs[i], '::before').backgroundColor;
    dot.style.boxShadow = k.dataset.k === 'f' ? 'inset 0 0 0 1.5px currentColor' : '';
    tl.textContent = k.querySelector('.u472-nm').textContent;
    tv.textContent = k.dataset.v;
    tp.textContent = '· ' + k.dataset.p;
    if (was >= 0) { si.classList.remove('is-tick'); void si.offsetWidth; si.classList.add('is-tick'); }
  }
  segs.forEach(function (s, k) { s.addEventListener('pointerenter', function () { show(k); }); });
  bar.addEventListener('pointerleave', function () { if (!root.querySelector('.u472-lg').contains(document.activeElement)) show(-1); });
  keys.forEach(function (b, k) {
    b.addEventListener('pointerenter', function () { show(k); });
    b.addEventListener('pointerleave', function () { if (document.activeElement !== b) show(-1); });
    b.addEventListener('focus', function () { show(k); });
    b.addEventListener('blur', function () { show(-1); });
    b.addEventListener('click', function () { show(k); });
  });
  function play() {
    root.classList.add('is-in');
    if (rm) { num.textContent = USED.toFixed(1); return; }
    var t0 = performance.now(), D = 1250;
    num.textContent = '0.0';
    (function step(now) {
      if (!root.isConnected) return;
      var k = Math.min(1, Math.max(0, (now - t0 - 120) / D)), e = 1 - Math.pow(1 - k, 3);
      num.textContent = (USED * e).toFixed(1);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  num.textContent = '0.0';
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); play(); } }, { threshold: .4 });
    io.observe(root);
  } else play();
})();
};
  /* LiveTable · Lucian UX/UI Prompt #227 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#227 */
  R['227'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var hr = root.querySelector('.u227-hr'), bd = root.querySelector('.u227-bd'), pz = root.querySelector('.u227-pz'), pzl = pz.querySelector('span'), pzn = pz.querySelector('em');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TH = ['Time', 'Amount', 'Status'], NM = ['Seoyeon K.', 'Junho L.', 'Haeun P.', 'Minjun C.', 'Yuna J.', 'Jiho H.', 'Jia Y.', 'Taemin O.'];
  var ST = [['Paid', '#10B981'], ['Packing', '#0EA5E9'], ['Reviewing', '#F59E0B']];
  var UNIT = 1, RH = 42, MAX = 6, seq = 0, now0 = Date.now();
  var rows = [], sort = { k: 0, d: -1 }, paused = false, queue = [], vis = true;
  var H = TH.map(function (t, i) {
    if (i === 2) { var s = document.createElement('span'); s.textContent = t; s.setAttribute('role', 'columnheader'); hr.appendChild(s); return null; }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'u227-th'; b.setAttribute('role', 'columnheader'); b.innerHTML = '<span></span><svg viewBox="0 0 9 9" aria-hidden="true"><path d="M2 3.5l2.5 2.5L7 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; b.firstChild.textContent = t;
    b.addEventListener('click', function () { sort = { k: i, d: sort.k === i ? -sort.d : -1 }; head(); place(); });
    hr.appendChild(b); return b;
  });
  function head() { H.forEach(function (b, i) { if (b) b.setAttribute('aria-sort', sort.k === i ? (sort.d > 0 ? 'ascending' : 'descending') : 'none'); }); }
  function make() {
    seq++; var a = Math.round((12 + Math.random() * 230)) * UNIT, o = { id: seq, t: Date.now(), a: a, n: NM[seq % NM.length], s: ST[Math.floor(Math.random() * 3)] };
    var r = document.createElement('div'); r.className = 'u227-r'; r.setAttribute('role', 'row'); r.style.setProperty('--c', o.s[1]);
    r.innerHTML = '<span class="nm" role="cell"><b></b><small></small></span><span class="am" role="cell"></span><span class="st" role="cell"></span>';
    r.querySelector('b').textContent = o.n; r.querySelector('.am').textContent = '₫' + a.toLocaleString('vi-VN'); r.querySelector('.st').textContent = o.s[0];
    o.el = r; o.ago = r.querySelector('small'); return o;
  }
  function ago(o) { var s = Math.round((Date.now() - o.t) / 1000); return s < 3 ? 'now' : s + 's ago'; }
  function place() {
    rows.sort(function (x, y) { var v = sort.k === 1 ? x.a - y.a : x.t - y.t; return v * sort.d || y.id - x.id; });
    rows.forEach(function (o, i) { o.el.style.transform = 'translateY(' + (i * RH) + 'px)'; o.el.style.opacity = i < MAX ? 1 : 0; o.ago.textContent = ago(o); });
    while (rows.length > MAX + 2) { var g = rows.pop(); (function (el) { setTimeout(function () { el.remove(); }, 450); })(g.el); }
  }
  function push(o, glow) {
    o.el.style.transition = 'none'; o.el.style.transform = 'translateY(' + (sort.k === 0 && sort.d < 0 ? -RH : MAX * RH) + 'px)'; o.el.style.opacity = 0;
    bd.appendChild(o.el); void o.el.offsetWidth; o.el.style.transition = '';
    if (glow && !rm) { o.el.classList.remove('is-new'); void o.el.offsetWidth; o.el.classList.add('is-new'); }
    rows.push(o); place();
  }
  function label() { pzl.textContent = paused ? 'Resume' : 'Pause'; pzn.textContent = paused && queue.length ? 'New orders: ' + queue.length + '' : ''; root.classList.toggle('is-pause', paused); }
  pz.addEventListener('click', function () {
    paused = !paused;
    if (!paused) queue.splice(0).forEach(function (o, i) { setTimeout(function () { push(o, true); }, rm ? 0 : i * 90); });
    label();
  });
  for (var i = 0; i < 5; i++) { var o = make(); o.t = now0 - (5 - i) * 7000; push(o, false); }
  head(); label();
  (function loop() {
    if (!root.isConnected) return;
    if (vis) { var o = make(); if (paused) { queue.push(o); label(); } else push(o, true); }
    setTimeout(loop, rm ? 5000 : 2300);
  })();
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(root);
})();
};
  /* SlidingPillTabs · Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039 */
  R['039'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var tabs = Array.prototype.slice.call(root.querySelectorAll('.u039-tab'));
  var pill = root.querySelector('.u039-pill');
  var panel = root.querySelector('.u039-panel');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DATA = [
    [['Midnight Drive', 'Lumen · Album', '3:40', 'linear-gradient(140deg,#0EA5C6,#FF6B8B)'], ['Design Talk #42', 'Motion Lab · Podcast', '48m', 'linear-gradient(140deg,#22C3A6,#3D8BFF)'], ['Walking Slowly', 'Audiobook · Chapter 2', '1h 12m', 'linear-gradient(140deg,#FFB547,#FF7A45)'], ['Neon Garden', 'Kiri · Single', '2:58', 'linear-gradient(140deg,#3D8BFF,#B04FD0)']],
    [['Midnight Drive', 'Lumen · Album', '3:40', 'linear-gradient(140deg,#0EA5C6,#FF6B8B)'], ['Neon Garden', 'Kiri · Single', '2:58', 'linear-gradient(140deg,#3D8BFF,#B04FD0)'], ['Paper Moon', 'Haru · EP', '4:12', 'linear-gradient(140deg,#FF8A65,#FFC24B)'], ['Blue Hour', 'Sola · Album', '3:05', 'linear-gradient(140deg,#0EA5E9,#22C3A6)']],
    [['Design Talk #42', 'Motion Lab · New episode', '48m', 'linear-gradient(140deg,#22C3A6,#3D8BFF)'], ['People at Work', 'Studio F · Ep. 18', '36m', 'linear-gradient(140deg,#FF7A93,#0EA5C6)'], ['Code Review Radio', 'Devcast · Ep. 7', '52m', 'linear-gradient(140deg,#5B8CFF,#22C3A6)'], ['Morning Briefing', 'Daily · Today', '12m', 'linear-gradient(140deg,#FFB547,#E5484D)']],
    [['Walking Slowly', 'Audiobook · On chapter 2', '1h 12m', 'linear-gradient(140deg,#FFB547,#FF7A45)'], ['Small Habits', 'Audiobook · Not started', '6h', 'linear-gradient(140deg,#0EA5C6,#3D8BFF)'], ['Ocean Hours', 'Audiobook · Finished', '4h 30m', 'linear-gradient(140deg,#0EA5E9,#5B8CFF)'], ['Night Library', 'Audiobook · New', '8h', 'linear-gradient(140deg,#B04FD0,#FF6B8B)']]
  ];
  var cur = 0, list = null;
  function movePill(animate) {
    var t = tabs[cur];
    if (!animate) pill.style.transition = 'none';
    pill.style.setProperty('--x', t.offsetLeft + 'px');
    pill.style.setProperty('--w', t.offsetWidth + 'px');
    if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
  }
  function make(i) {
    var ul = document.createElement('ul');
    ul.className = 'u039-list';
    ul.innerHTML = DATA[i].map(function (r, k) {
      return '<li class="u039-row" style="transition-delay:' + (k * 45) + 'ms"><span class="u039-art" style="--g:' + r[3] + '" aria-hidden="true"></span><span><b>' + r[0] + (i === 0 && k === 0 ? '<span class="u039-badge">Playing</span>' : '') + '</b><small>' + r[1] + '</small></span><em>' + r[2] + '</em></li>';
    }).join('');
    return ul;
  }
  function select(i, focus) {
    if (i === cur && list) return;
    var dir = i > cur ? 1 : -1;
    cur = i;
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    if (focus) tabs[i].focus();
    movePill(true);
    var next = make(i), old = list;
    list = next;
    if (!old || rm) { if (old) old.remove(); panel.appendChild(next); return; }
    Array.prototype.forEach.call(next.children, function (r) { r.style.transform = 'translateX(' + (dir * 70) + '%)'; r.style.opacity = '0'; });
    panel.appendChild(next);
    void next.offsetWidth;
    Array.prototype.forEach.call(next.children, function (r) { r.style.transform = ''; r.style.opacity = ''; });
    Array.prototype.forEach.call(old.children, function (r) { r.style.transform = 'translateX(' + (-dir * 60) + '%)'; r.style.opacity = '0'; });
    setTimeout(function () { old.remove(); }, 700);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(i); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); select((i + d + tabs.length) % tabs.length, true); }
    });
  });
  var uid = 'u039-' + Math.random().toString(36).slice(2, 7);
  panel.id = uid;
  tabs.forEach(function (t) { t.setAttribute('aria-controls', uid); });
  list = make(0);
  panel.appendChild(list);
  tabs.forEach(function (t, k) { t.tabIndex = k === 0 ? 0 : -1; });
  movePill(false);
})();
};
  /* StretchySwitch · Lucian UX/UI Prompt #013 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#013 */
  R['013'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var sw = root.querySelector('.u013-sw');
  var knob = root.querySelector('.u013-knob');
  var lab = root.querySelector('.u013-lab');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var id = 'u013-l-' + Math.random().toString(36).slice(2, 7);
  lab.id = id;
  sw.setAttribute('aria-labelledby', id);
  var on = false, t = 0;

  function set(v) {
    on = v;
    root.classList.toggle('is-on', v);
    sw.setAttribute('aria-checked', String(v));
    if (!rm) {
      root.classList.add('is-stretch');
      clearTimeout(t);
      t = setTimeout(function () { root.classList.remove('is-stretch'); }, 170);
    }
  }
  var drag = null;
  sw.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    drag = { x: e.clientX, moved: false, start: on ? 72 : 8 };
    sw.setPointerCapture(e.pointerId);
  });
  sw.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var k = sw.getBoundingClientRect().width / sw.offsetWidth || 1;
    var dx = (e.clientX - drag.x) / k;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (!drag.moved) return;
    root.classList.add('is-drag');
    var x = Math.max(8, Math.min(72, drag.start + dx));
    knob.style.left = x + 'px';
    knob.style.width = (60 + Math.min(18, Math.abs(dx) * 0.25)) + 'px';
  });
  function end(e) {
    if (!drag) return;
    var d = drag; drag = null;
    root.classList.remove('is-drag');
    var x = parseFloat(knob.style.left || (on ? 72 : 8));
    knob.style.left = ''; knob.style.width = '';
    if (d.moved) { set(x > 40); sw._skip = true; }
  }
  sw.addEventListener('pointerup', end);
  sw.addEventListener('pointercancel', end);
  sw.addEventListener('click', function () {
    if (sw._skip) { sw._skip = false; return; }
    set(!on);
  });
})();
};
  /* DragAndDropUpload · Lucian UX/UI Prompt #032 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#032 */
  R['032'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var zone = root.querySelector('.u032-zone');
  var pick = root.querySelector('.u032-file');
  var list = root.querySelector('.u032-list');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TYPE = { pdf: '#E5484D', png: '#3D8BFF', jpg: '#22A06B', jpeg: '#22A06B', fig: '#0EA5C6' };
  function size(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function run(row, bytes, fail) {
    row.className = 'u032-row';
    var st = row.querySelector('.u032-st');
    var sm = row.querySelector('small');
    st.innerHTML = '<span class="u032-spin" aria-hidden="true"></span>';
    var p = 0, t0 = performance.now(), D = rm ? 300 : 1800 + Math.random() * 900;
    (function f(now) {
      if (!root.isConnected) return;
      p = Math.min(1, (now - t0) / D);
      var shown = fail ? Math.min(p, 0.62) : p;
      row.style.setProperty('--p', shown.toFixed(3));
      sm.textContent = size(bytes * shown) + ' / ' + size(bytes) + ' · ' + Math.round(shown * 100) + '%';
      if (fail && p >= 0.62) {
        row.classList.add('fail');
        sm.textContent = 'Connection lost · stopped at ' + Math.round(shown * 100) + '%';
        st.outerHTML = '<button class="u032-retry" type="button">Retry</button>';
        row.querySelector('.u032-retry').addEventListener('click', function () { var r = row.querySelector('.u032-retry'); r.outerHTML = '<span class="u032-st"></span>'; run(row, bytes, false); });
        return;
      }
      if (p < 1) requestAnimationFrame(f);
      else { row.classList.add('done'); sm.textContent = size(bytes) + ' · Uploaded'; st.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l3 3 6-6.4"/></svg>'; }
    })(t0);
  }
  function add(name, bytes, fail) {
    var ext = (name.split('.').pop() || '').toLowerCase();
    var li = document.createElement('li');
    li.className = 'u032-row';
    li.innerHTML = '<span class="u032-ic" style="--c:' + (TYPE[ext] || '#8E8A97') + '" aria-hidden="true">' + (ext.slice(0, 3).toUpperCase() || 'FILE') + '</span><span class="u032-meta"><b></b><small></small></span><span class="u032-st"></span><span class="u032-bar" aria-hidden="true"></span>';
    li.querySelector('b').textContent = name;
    list.insertBefore(li, list.firstChild);
    while (list.children.length > 3) list.lastElementChild.remove();
    run(li, bytes, fail);
  }
  zone.addEventListener('click', function () { pick.click(); });
  pick.addEventListener('change', function () {
    Array.prototype.forEach.call(pick.files, function (f) { add(f.name, f.size, false); });
    pick.value = '';
  });
  var depth = 0;
  zone.addEventListener('dragenter', function (e) { e.preventDefault(); depth++; root.classList.add('is-over'); });
  zone.addEventListener('dragover', function (e) { e.preventDefault(); });
  zone.addEventListener('dragleave', function () { if (--depth <= 0) { depth = 0; root.classList.remove('is-over'); } });
  zone.addEventListener('drop', function (e) {
    e.preventDefault(); depth = 0; root.classList.remove('is-over');
    Array.prototype.forEach.call(e.dataTransfer.files, function (f) { add(f.name, f.size, false); });
  });
  add('brand-guide.pdf', 18.4 * 1048576, true);
  add('main-banner@2x.png', 4.2 * 1048576, false);
})();
};
  /* CopyButtonThatTurnsIntoACheck · Lucian UX/UI Prompt #008 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#008 */
  R['008'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var btn = root.querySelector('.u008-btn');
  var cmd = root.querySelector('.u008-cmd');
  var tip = root.querySelector('.u008-tip');
  var tabs = Array.prototype.slice.call(root.querySelectorAll('.u008-tab'));
  var t = 0;
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  tip.textContent = '';
  function text() { return cmd.textContent + ' @lucian/motion'; }
  function write(s) {
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(s).catch(function () {}); } catch (e) {  }
    return Promise.resolve();
  }
  btn.addEventListener('click', function () {
    write(text());
    clearTimeout(t);
    root.classList.remove('is-copied');
    void root.offsetWidth;
    root.classList.add('is-copied');
    tip.textContent = 'Copied';
    t = setTimeout(function () { if (root.isConnected) { root.classList.remove('is-copied'); tip.textContent = ''; } }, 1800);
  });
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(i); });
    tab.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); var n = (i + d + tabs.length) % tabs.length; select(n); tabs[n].focus(); }
    });
  });
  function select(i) {
    tabs.forEach(function (tb, k) { tb.setAttribute('aria-selected', String(k === i)); tb.tabIndex = k === i ? 0 : -1; });
    cmd.textContent = tabs[i].dataset.cmd;
    if (cmd.animate && !rm) cmd.animate([{ transform: 'translateY(-60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.34,1.45,.64,1)' });
  }
  tabs.forEach(function (tb, k) { tb.tabIndex = k === 0 ? 0 : -1; });
})();
};
  /* ProgressDownloadButton · Lucian UX/UI Prompt #004 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#004 */
  R['004'] = function (__r) {
  var __cs = { previousElementSibling: __r };
(function () {
  var root = __cs.previousElementSibling;
  var btn = root.querySelector('.u004-btn');
  var pct = root.querySelector('.u004-pct');
  var eta = root.querySelector('.u004-eta');
  var live = root.querySelector('.u004-live');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = 0, timers = [], p = 0, t0 = 0, DUR = rm ? 600 : 3200;
  function later(fn, ms) { timers.push(setTimeout(function () { if (root.isConnected) fn(); }, ms)); }
  function clear() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); raf = 0; }
  function set(v) {
    p = v;
    btn.style.setProperty('--p', v.toFixed(4));
    pct.textContent = Math.round(v * 100) + '%';
  }
  function curve(x) { return Math.min(1, x + Math.sin(x * Math.PI * 3) * 0.045 * (1 - x)); }
  function step(now) {
    if (!root.isConnected) return;
    var x = Math.min(1, (now - t0) / DUR);
    set(curve(x));
    var left = Math.max(0, Math.ceil((1 - x) * DUR / 1000 * 2.2));
    eta.textContent = left > 0 ? left + 's left' : 'Finishing up';
    if (x < 1) raf = requestAnimationFrame(step);
    else finish();
  }
  function finish() {
    root.dataset.state = 'fold';
    live.textContent = 'Download complete';
    later(function () { root.dataset.state = 'done'; }, rm ? 100 : 650);
    later(reset, rm ? 1600 : 3400);
  }
  function reset() { clear(); root.dataset.state = 'idle'; set(0); live.textContent = ''; }
  btn.addEventListener('click', function () {
    var s = root.dataset.state;
    if (s === 'run') {
      clear();
      root.dataset.state = 'idle';
      set(0);
      live.textContent = 'Download canceled';
      return;
    }
    if (s !== 'idle') { reset(); return; }
    clear();
    set(0);
    root.dataset.state = 'run';
    live.textContent = 'Download started';
    later(function () { t0 = performance.now(); raf = requestAnimationFrame(step); }, rm ? 0 : 260);
  });
})();
};

})();
