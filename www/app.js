'use strict';
const $ = id => document.getElementById(id), esc = Geo.esc, native = window.Android, ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), android = !native && /Android/.test(navigator.userAgent);
const ic = (d, t = '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>${t}`;
const I = {
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5"/>', me: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  set: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  area: '<path d="M4 8 14 4l6 8-5 8-10-2z"/>', line: '<path d="M5 19 10 9l5 5 4-9"/>', point: '<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>', ok: '<path d="m5 12 5 5 9-10"/>', play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M8 5v14M16 5v14"/>'
};
[['bFilter', 'filter'], ['bLayer', 'layers'], ['bMe', 'me'], ['bList', 'list', 'Χωράφια'], ['bNew', 'plus', 'Νέα μέτρηση'], ['bSet', 'set', 'Ρυθμίσεις'],
  ['bUndo', 'undo', 'Πίσω'], ['bRedo', 'redo', 'Μπροστά'], ['bDel', 'bin', 'Σβήσε σημείο'], ['bCancel', 'x', 'Άκυρο']].forEach(([id, i, t]) => $(id).innerHTML = ic(I[i], t));

/* ---------- αποθήκευση ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast('Δεν έγινε αποθήκευση: γέμισε ο χώρος της εφαρμογής.'); return false; } };
let items = load('items', []);
const cfg = Object.assign({ unit: 'str', base: 'sat', theme: 'dark', kaek: true, fAfm: [], fCrop: [], fSee: 'all', view: [[38.6, 23.2], 7] }, load('cfg', {}));
const saveItems = () => store('items', items), saveCfg = () => store('cfg', cfg);

/* ---------- μονάδες ---------- */
const num = (v, d) => v.toLocaleString('el-GR', { minimumFractionDigits: d, maximumFractionDigits: d });
const UNITS = { str: ['στρέμματα', 1000, 3, 'στρ.'], m2: ['τετραγωνικά μέτρα', 1, 0, 'τ.μ.'], ha: ['εκτάρια', 10000, 4, 'εκτ.'], ac: ['acres', 4046.8564224, 3, 'ac'] };
const fArea = (a, u = cfg.unit) => [num(a / UNITS[u][1], UNITS[u][2]), UNITS[u][3]];
const fLen = m => m < 1000 ? num(m, m < 100 ? 1 : 0) + ' μ.' : num(m / 1000, 3) + ' χλμ.';
const fPt = q => q[0].toFixed(6) + ', ' + q[1].toFixed(6);
const main = o => o.type === 'area' ? fArea(Geo.area(o.pts)).join(' ') : o.type === 'line' ? fLen(Geo.length(o.pts)) : 'Σημείο';

/* ---------- χάρτης ---------- */
const map = L.map('map', { zoomControl: false, maxZoom: 21, attributionControl: false }).setView(...cfg.view);
L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);
const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const BASES = {
  sat: L.layerGroup([L.tileLayer(esri + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 18, attribution: 'Εικόνες © Esri, Maxar' }),
    L.tileLayer(esri + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 18 })]),
  osm: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: 19, className: 'osm', attribution: '© OpenStreetMap' })
};
let warned = false;
const tileFail = () => { if (!warned) { warned = true; toast('Ο χάρτης δεν φορτώνει (ίσως δεν έχεις ίντερνετ). Η μέτρηση με GPS δουλεύει κανονικά.'); } };
[BASES.sat.getLayers()[0], BASES.osm].forEach(l => { l.on('tileerror', tileFail); l.on('tileload', () => { warned = false; }); });
const setBase = b => { Object.values(BASES).forEach(l => map.removeLayer(l)); cfg.base = BASES[b] ? b : 'sat'; BASES[cfg.base].addTo(map); saveCfg(); };
map.on('moveend', () => { const c = map.getCenter(); cfg.view = [[c.lat, c.lng], map.getZoom()]; saveCfg(); drawSaved(); if (M) drawHandles(); Kaek.draw(); });

const saved = L.layerGroup().addTo(map), draft = L.layerGroup().addTo(map), handles = L.layerGroup().addTo(map);
const icon = (cls, size, html = '') => L.divIcon({ className: cls, iconSize: [size, size], html });
const fit = pts => { if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 17)); else map.fitBounds(pts, { paddingTopLeft: [40, 120], paddingBottomRight: [60, 200], maxZoom: 19 }); };
/* ---------- εγκατάσταση (Android) ---------- */
function showInstall() { $('iBar').hidden = !installer || !!cfg.noInstall || !!M; }
async function install() {
  const e = installer; if (!e) return; installer = null; showInstall(); closeSheet(); e.prompt();
  if ((await e.userChoice).outcome === 'accepted') toast('Η εφαρμογή DMA μπαίνει στην αρχική οθόνη. Από εδώ και πέρα άνοιγέ την από εκεί.');
}
// Φίλτρο, κοινό για χάρτη και λίστα: πρώτα ΑΦΜ, μετά καλλιέργεια μέσα σε αυτά τα ΑΦΜ, μετά επίσκεψη. Κενή λίστα = όλα, '' = χωρίς τιμή.
const Filter = (() => {
  let peek = null; // χωράφι που άνοιξε από τη λίστα φαίνεται, ακόμη κι αν το κρύβει το φίλτρο
  const A = o => o.afm || '', C = o => o.crop || '', name = { afm: v => v ? 'ΑΦΜ ' + v : 'Χωρίς ΑΦΜ', crop: v => Geo.CROPS[v] || 'Χωρίς καλλιέργεια', see: v => ({ all: 'Όλα', todo: 'Απομένουν', seen: 'Τα είδα' })[v] }, sees = (v, o) => v === 'all' || !!o.seen === (v === 'seen');
  const list = v => Array.isArray(v) ? v : [];
  // Κρατά μόνο τιμές που υπάρχουν ακόμη, ώστε ένα παλιό φίλτρο να μη κρύβει τα πάντα
  const state = () => {
    const afm = list(cfg.fAfm).filter(v => items.some(o => A(o) === v)), inA = afm.length ? items.filter(o => afm.includes(A(o))) : items;
    const crop = list(cfg.fCrop).filter(v => inA.some(o => C(o) === v)); const inC = crop.length ? inA.filter(o => crop.includes(C(o))) : inA, see = ['todo', 'seen'].includes(cfg.fSee) ? cfg.fSee : 'all'; return { afm, crop, see, inA, inC, out: inC.filter(o => sees(see, o)) };
  };
  let cur = null;
  const label = s => [...s.afm.map(name.afm), ...s.crop.map(name.crop), ...(s.see === 'all' ? [] : [name.see(s.see)])].join(', ');
  const setSee = v => { cfg.fSee = v; peek = null; saveCfg(); drawSaved(); };
  const bar = () => {
    cur = state(); const on = items.length > 0 && (cur.afm.length + cur.crop.length > 0 || cur.see !== 'all'), b = $('fBar'); cur.ids = new Set(cur.out.map(o => o.id));
    $('bFilter').classList.toggle('on', on); $('bFilter').setAttribute('aria-pressed', on); b.hidden = !on || !!M; showInstall();
    if (on) b.innerHTML = `<span><b>Στον χάρτη ${cur.out.length} από ${items.length}</b><small>${esc(label(cur))}</small></span><i>Όλα</i>`;
  };
  const shows = o => cur.ids.has(o.id) || o.id === peek;
  const reveal = id => { if (cur.ids.has(id) || peek === id || !items.some(o => o.id === id)) return; peek = id; drawSaved(); };
  const clear = () => { peek = null; cfg.fAfm = []; cfg.fCrop = []; cfg.fSee = 'all'; saveCfg(); drawSaved(); };
  const drop = id => { if (peek === id) peek = null; };
  // back: από τη λίστα, το φίλτρο γυρίζει πίσω σε αυτήν αντί για τον χάρτη
  function open(back) {
    sheet('Φίλτρο', items.length ? `<h3>1. ΑΦΜ καλλιεργητή</h3><input class="f" id="fq" type="search" inputmode="numeric" placeholder="Αναζήτηση ΑΦΜ" aria-label="Αναζήτηση ΑΦΜ" hidden><div class="chips" id="fAl"></div><h3>2. Καλλιέργεια</h3><div class="chips" id="fCl"></div><h3>3. Επίσκεψη</h3><div class="chips" id="fSl"></div>
      <div class="acts"><button id="fAll">Καθάρισμα</button><button id="fGo" class="main"></button></div>` : '<p>Δεν έχεις αποθηκεύσει χωράφια ακόμη.</p>');
    if (!items.length) return;
    const vals = [...new Set([...items].sort((a, b) => b.at - a.at).map(A))].sort((a, b) => !a - !b); $('fq').hidden = vals.length <= 8;
    const draw = () => {
      const { afm, crop, see, inA, inC, out } = state(), q = $('fq').value.replace(/\D/g, '');
      const chip = (k, v, on, n) => `<button data-k="${k}" data-v="${esc(v)}" aria-pressed="${on}">${esc(k === 'afm' && v ? v : name[k](v))} (${n})</button>`;
      $('fAl').innerHTML = vals.filter(v => !q || v.includes(q) || afm.includes(v)).map(v => chip('afm', v, afm.includes(v), items.filter(o => A(o) === v).length)).join('');
      $('fCl').innerHTML = [...Object.keys(Geo.CROPS), ''].map(v => [v, inA.filter(o => C(o) === v).length]).filter(x => x[1]).map(([v, n]) => chip('crop', v, crop.includes(v), n)).join('');
      $('fSl').innerHTML = ['all', 'todo', 'seen'].map(v => chip('see', v, see === v, inC.filter(o => sees(v, o)).length)).join('');
      $('fAll').disabled = !afm.length && !crop.length && see === 'all'; $('fGo').disabled = !out.length && !back; $('fGo').textContent = `Εμφάνιση ${out.length} από ${items.length}`;
      each('[data-k]', d => {
        if (d.k === 'see') { setSee(d.v); return draw(); }
        const now = state(), l = d.k === 'afm' ? now.afm : now.crop, next = l.includes(d.v) ? l.filter(x => x !== d.v) : [...l, d.v];
        cfg.fAfm = d.k === 'afm' ? next : now.afm; cfg.fCrop = d.k === 'crop' ? next : now.crop; cfg.fCrop = state().crop; peek = null; saveCfg(); drawSaved(); draw();
      });
    };
    $('fq').oninput = draw; $('fAll').onclick = () => { clear(); $('fq').value = ''; draw(); };
    $('fGo').onclick = () => { if (back) return back(); const l = state().out; closeSheet(); fit(l.flatMap(o => o.pts)); };
    draw();
  }
  return { bar, shows, reveal, drop, clear, open, state, label, setSee };
})();
function drawSaved() {
  saved.clearLayers(); Filter.bar();
  for (const o of items) {
    if (!Filter.shows(o)) continue;
    if (M && M.editId === o.id) continue;
    const tap = e => { if (M) return; L.DomEvent.stopPropagation(e); detail(o.id); };
    const st = { color: o.color, weight: 3, fillColor: o.seen ? '#2e9e44' : o.color, fillOpacity: o.seen ? .5 : .25, bubblingMouseEvents: true };
    let big = true;
    if (o.type === 'point') L.circleMarker(o.pts[0], { ...st, radius: 9, color: '#fff', fillOpacity: 1 }).on('click', tap).addTo(saved);
    else {
      const s = (o.type === 'area' ? L.polygon : L.polyline)(o.pts, { ...st, weight: o.type === 'line' ? 5 : 3 }).on('click', tap).addTo(saved), b = s.getBounds();
      big = map.latLngToContainerPoint(b.getNorthEast()).distanceTo(map.latLngToContainerPoint(b.getSouthWest())) > 110;
    }
    if (big && !M && map.getZoom() > 11) L.marker(Geo.centre(o.pts), { interactive: false, icon: icon('nm' + (o.type === 'point' ? ' pt' : '') + (o.seen ? ' sn' : ''), 0, `<span>${o.seen ? '✓ ' : ''}${esc(o.name)}${o.type === 'point' ? '' : '<br>' + main(o)}</span>`) }).addTo(saved);
    else if (o.seen && !M) L.marker(Geo.centre(o.pts), { interactive: false, icon: icon('tk', 18, ic(I.ok)) }).addTo(saved);
  }
}

/* ---------- μέτρηση ---------- */
// M = {type, mode:'tap'|'gps', pts, undo, redo, sel, editId, walking}
let M = null, shape = null;
const copy = p => p.map(q => q.slice());
const keep = () => { if (M) store('draft', { type: M.type, mode: M.mode, pts: M.pts, editId: M.editId }); else try { localStorage.removeItem('draft'); } catch {} };
const change = f => { M.undo.push(copy(M.pts)); if (M.undo.length > 200) M.undo.shift(); M.redo = []; f(); keep(); draw(); };
function start(type, mode, pts = [], editId = null) {
  closeSheet(); $('results').hidden = true;
  M = { type, mode, pts: copy(pts), undo: [], redo: [], sel: -1, editId, walking: false };
  map.doubleClickZoom.disable();
  document.body.classList.add('measuring');
  $('search').hidden = $('home').hidden = true; $('tools').hidden = $('read').hidden = false;
  if (mode === 'gps') { follow = true; gpsOn(); }
  keep(); drawSaved(); draw();
}
function stop() {
  M = null; keep(); map.doubleClickZoom.enable();
  document.body.classList.remove('measuring', 'gps');
  $('search').hidden = $('home').hidden = false; $('tools').hidden = $('read').hidden = true;
  keepOn(false); draft.clearLayers(); handles.clearLayers(); drawSaved();
}
const need = { area: 3, line: 2, point: 1 };
function readout() {
  const n = M.pts.length, left = need[M.type] - n;
  const put = (v, u) => { $('big').innerHTML = `${v}<small>${u}</small>`; };
  if (M.type === 'area') { put(...fArea(Geo.area(M.pts))); $('sub').textContent = n > 2 ? `Περίμετρος ${fLen(Geo.length(M.pts, true))}, ${n} σημεία` : ''; }
  else if (M.type === 'line') { const s = fLen(Geo.length(M.pts)).split(' '); put(...s); $('sub').textContent = n > 1 ? `${n} σημεία` : ''; }
  else { put('Σημείο', ''); $('sub').textContent = n ? fPt(M.pts[0]) : ''; }
  if (left > 0) $('sub').textContent = M.mode === 'gps' ? (M.type === 'point' ? 'Στάσου στο σημείο και πάτησε «Σημείο εδώ»' : 'Πάτησε «Ξεκίνα» και περπάτησε, ή βάλε μόνο τις γωνίες με «Σημείο εδώ»')
    : M.type === 'point' ? 'Πάτησε στον χάρτη' : `Πάτησε στον χάρτη ${M.type === 'area' ? 'τις γωνίες του χωραφιού' : 'τη διαδρομή'} (${left === 1 ? 'ακόμη 1 σημείο' : 'ακόμη ' + left + ' σημεία'})`;
}
function draw() {
  draft.clearLayers();
  const st = { color: '#ffd60a', weight: 4, interactive: false };
  shape = M.type === 'point' ? null : (M.type === 'area' && M.pts.length > 2 ? L.polygon(M.pts, { ...st, fillOpacity: .25 }) : L.polyline(M.pts, st)).addTo(draft);
  readout(); drawHandles();
  const cross = M.type === 'area' && Geo.crosses(M.pts);
  $('warn').hidden = !cross; $('warn').textContent = 'Οι πλευρές διασταυρώνονται, το εμβαδόν δεν είναι σωστό.';
  const g = M.mode === 'gps';
  document.body.classList.toggle('gps', g); $('gpsbar').hidden = !g;
  $('bWalk').hidden = M.type === 'point'; $('bWalk').className = M.walking ? 'red' : ''; $('bWalk').innerHTML = M.walking ? ic(I.pause, 'Παύση') : ic(I.play, M.pts.length ? 'Συνέχισε' : 'Ξεκίνα');
  keepOn(g);
  $('bUndo').disabled = !M.undo.length; $('bRedo').disabled = !M.redo.length; $('bDel').disabled = M.sel < 0; $('bDone').disabled = M.pts.length < need[M.type];
  $('bDone').textContent = g && M.type !== 'point' ? 'Τέλος μέτρησης' : 'Αποθήκευση';
}
function drawHandles() {
  handles.clearLayers();
  if (M.walking) return;
  const P = M.pts, n = P.length, box = map.getBounds().pad(.1), seen = P.map((q, i) => i).filter(i => box.contains(P[i]));
  if (seen.length <= 250) for (const i of seen) {
    const k = L.marker(P[i], { draggable: true, autoPan: false, zIndexOffset: 1000, icon: icon('v' + (i === M.sel ? ' sel' : ''), 44) }).addTo(handles);
    let before;
    k.on('click', () => { M.sel = M.sel === i ? -1 : i; draw(); });
    k.on('dragstart', () => { before = copy(M.pts); [...handles.getLayers()].forEach(l => l !== k && !l.options.draggable && handles.removeLayer(l)); });
    k.on('drag', () => { const c = k.getLatLng(); M.pts[i] = [c.lat, c.lng]; shape?.setLatLngs(M.pts); readout(); });
    k.on('dragend', () => { const now = M.pts; M.pts = before; change(() => { M.pts = now; M.sel = i; }); });
  }
  if (M.type === 'point') return;
  const last = M.type === 'area' && n > 2 ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = P[i], b = P[(i + 1) % n], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!box.contains(mid) || map.latLngToContainerPoint(a).distanceTo(map.latLngToContainerPoint(b)) < 80) continue;
    L.marker(mid, { interactive: false, icon: icon('len', 0, `<span>${fLen(Geo.dist(a, b))}</span>`) }).addTo(handles);
    L.marker(mid, { icon: icon('mid', 40) }).on('click', () => change(() => { M.pts.splice(i + 1, 0, mid); M.sel = i + 1; })).addTo(handles);
  }
}
const addPoint = q => change(() => { if (M.type === 'point') M.pts = [q]; else M.pts.push(q); M.sel = -1; });
map.on('click', e => { $('results').hidden = true; $('q').blur(); if (M && M.mode === 'tap') { const c = e.latlng.wrap(); addPoint([c.lat, c.lng]); } });
const step = (from, to) => { if (!M[from].length) return; M[to].push(copy(M.pts)); M.pts = M[from].pop(); M.sel = -1; keep(); draw(); };
$('bUndo').onclick = () => step('undo', 'redo'); $('bRedo').onclick = () => step('redo', 'undo');
$('bDel').onclick = () => change(() => { M.pts.splice(M.sel, 1); M.sel = -1; });
$('bCancel').onclick = cancel;
function cancel() {
  const d = M; stop();
  if (d.undo.length || (d.pts.length && !d.editId)) toast('Η μέτρηση ακυρώθηκε.', () => { start(d.type, 'tap', d.pts, d.editId); });
}
$('bDone').onclick = () => {
  if (M.mode === 'gps' && M.type !== 'point') { M.mode = 'tap'; M.walking = false; keep(); draw(); fit(M.pts); toast('Έλεγξε το σχήμα. Σύρε όποιο σημείο θέλεις και πάτησε «Αποθήκευση».'); return; }
  const old = items.find(o => o.id === M.editId);
  if (old) { const before = items; items = items.map(o => o === old ? { ...o, pts: M.pts } : o); if (!saveItems()) { items = before; return; } const id = old.id; stop(); detail(id); }
  else form({ id: null, type: M.type, name: '', note: '', color: COLORS[0], pts: M.pts });
};

/* ---------- GPS ---------- */
let watch = null, pos = null, follow = false;
const meDot = L.marker([0, 0], { interactive: false, icon: icon('me', 22), zIndexOffset: 500 }), meRing = L.circle([0, 0], { radius: 1, color: '#1a73e8', weight: 1, fillOpacity: .12, interactive: false });
const MAXACC = 15, MINSTEP = 2;
function gpsOn() {
  if (!navigator.geolocation) return toast('Η συσκευή δεν δίνει θέση GPS.');
  if (watch !== null && pos) { map.setView(pos.q, Math.max(map.getZoom(), 17)); return; }
  if (watch !== null) navigator.geolocation.clearWatch(watch); // ακόμη χωρίς θέση: ξαναδοκιμάζει
  info('Αναζήτηση GPS…'); let first = true;
  watch = navigator.geolocation.watchPosition(p => {
    pos = { q: [p.coords.latitude, p.coords.longitude], acc: p.coords.accuracy, at: Date.now() };
    meDot.setLatLng(pos.q).addTo(map); meRing.setLatLng(pos.q).setRadius(pos.acc).addTo(map); $('bMe').classList.add('on');
    if (first) { map.setView(pos.q, Math.max(map.getZoom(), 17)); first = false; } else if (follow) map.panTo(pos.q);
    const good = pos.acc <= MAXACC;
    info(`Ακρίβεια GPS ±${num(pos.acc, 0)} μ.` + (good ? M?.walking ? ', καταγράφει' : '' : ', αδύναμο σήμα' + (M?.walking ? ': δεν καταγράφει' : '')));
    if (M?.walking && good) { const l = M.pts[M.pts.length - 1]; if (!l || Geo.dist(l, pos.q) >= MINSTEP) addPoint(pos.q); }
  }, e => {
    if (e.code !== 1) { // προσωρινή απώλεια: η παρακολούθηση και η καταγραφή συνεχίζουν μόλις επανέλθει
      info(pos ? 'Χάθηκε το σήμα GPS, περιμένω…' : 'Αναζήτηση GPS… βγες σε ανοιχτό χώρο.');
      if (e.code === 2 && !pos) toast('Δεν βρέθηκε θέση. Έλεγξε ότι η Τοποθεσία είναι ανοιχτή και πάτησε ξανά.');
      return;
    }
    gpsOff(); if (M?.walking) { M.walking = false; draw(); }
    const t = 'Δεν δόθηκε άδεια τοποθεσίας. Δώσε την από τις ρυθμίσεις του κινητού.';
    info(t); toast(t);
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function gpsOff() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = pos = null; follow = false; meDot.remove(); meRing.remove(); $('bMe').classList.remove('on'); }
const info = t => { $('gpsinfo').textContent = t; };
map.on('dragstart', () => { follow = false; });
$('bMe').onclick = () => { follow = true; gpsOn(); };
$('bWalk').onclick = () => { M.walking = !M.walking; M.sel = -1; follow = M.walking; gpsOn(); draw(); };
$('bCorner').onclick = () => {
  if (!pos || Date.now() - pos.at > 15000) { gpsOn(); return toast('Περίμενε να βρεθεί η θέση σου.'); }
  addPoint(pos.q); if (pos.acc > MAXACC) toast(`Το σημείο μπήκε, αλλά με ακρίβεια μόνο ±${num(pos.acc, 0)} μ.`);
};

/* ---------- φύλλα ---------- */
const COLORS = ['#ffd60a', '#ff6b35', '#e6399b', '#35c2ff', '#7be04b', '#ffffff'];
let onClose = null;
function sheet(title, html, close) {
  onClose = close || null; $('toast').hidden = true;
  $('sheet').innerHTML = `<div class="hd"><h2>${esc(title)}</h2><button data-close aria-label="Κλείσιμο">${ic(I.x)}</button></div>${html}`;
  $('sheet').hidden = $('shade').hidden = false; $('sheet').scrollTop = 0;
  $('sheet').querySelector('[data-close]').onclick = closeSheet;
}
function closeSheet() { const f = onClose; onClose = null; $('sheet').hidden = $('shade').hidden = true; f?.(); }
$('shade').onclick = closeSheet;
const each = (s, f) => $('sheet').querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset, b));

$('bNew').onclick = () => {
  sheet('Τι θέλεις να μετρήσεις;', [['area', 'Εμβαδόν'], ['line', 'Απόσταση'], ['point', 'Σημείο']].map(([t, n]) =>
    `<div class="pick"><b>${ic(I[t])}${n}</b><button data-t="${t}" data-m="tap">Στον χάρτη</button><button data-t="${t}" data-m="gps" class="main">Με GPS</button></div>`).join('')
    + '<p>Στον χάρτη: πατάς τις γωνίες πάνω στη δορυφορική εικόνα. Με GPS: περπατάς γύρω από το χωράφι.</p>');
  each('[data-t]', d => start(d.t, d.m));
};
function form(o) {
  const names = { area: 'Χωράφι', line: 'Απόσταση', point: 'Σημείο' }, def = o.name || `${names[o.type]} ${items.filter(x => x.type === o.type).length + 1}`;
  const afms = [...new Set([...items].sort((a, b) => b.at - a.at).map(x => x.afm).filter(Boolean))].slice(0, 6); // για να μην ξαναγράφεται
  let color = o.color, crop = o.crop || null, irr = o.irr || null, vars = { olive: [], vine: [] }, foreign = false;
  if (crop) vars[crop] = [...(o.vars || [])];
  sheet(o.id ? 'Στοιχεία' : 'Αποθήκευση', `<label for="fN">Όνομα</label><input class="f" id="fN" maxlength="80" value="${esc(def)}">
    ${o.type === 'line' ? '' : '<p id="kMsg" role="status" hidden></p><button id="kFind" class="wide">Όνομα από το ΚΑΕΚ</button>'}
    <label for="fA">ΑΦΜ καλλιεργητή</label><input class="f" id="fA" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="9 ψηφία" aria-describedby="fAe" value="${esc(o.afm || '')}"><p id="fAe" role="alert" hidden></p>
    ${afms.length ? `<div class="chips" id="fAs">${afms.map(a => `<button data-afm="${a}">${a}</button>`).join('')}</div>` : ''}
    ${o.type === 'line' ? '' : `<label for="fK">Χαρτογραφικός κωδικός</label><input class="f" id="fK" autocomplete="off" maxlength="40" placeholder="Όπως στη δήλωση ΟΣΔΕ" value="${esc(o.carto || '')}">
    <label>Καλλιέργεια</label><div class="chips">${Object.entries(Geo.CROPS).map(([k, t]) => `<button data-crop="${k}">${t}</button>`).join('')}</div>
    <div id="vBox" hidden><label for="vq">Ποικιλία (μία ή περισσότερες)</label><div id="vSel" class="chips"></div>
      <input class="f" id="vq" type="search" autocomplete="off" placeholder="Γράψε για αναζήτηση" maxlength="60">
      <div class="chips" id="vTab"><button data-f="0">Ελληνικές</button><button data-f="1">Ξένες</button></div><div id="vList" tabindex="-1"></div></div>
    <label>Άρδευση</label><div class="chips">${Object.entries(Geo.IRR).map(([k, t]) => `<button data-irr="${k}" aria-pressed="${k === irr}">${t}</button>`).join('')}</div>`}
    <label for="fT">Σημειώσεις (όνομα καλλιεργητή, ΚΑΕΚ)</label><textarea class="f" id="fT" rows="3">${esc(o.note)}</textarea>
    <label>Χρώμα</label><div class="chips cols">${COLORS.map((c, i) => `<button data-c="${c}" style="background-color:${c}" aria-label="Χρώμα ${i + 1}" aria-pressed="${c === color}"></button>`).join('')}</div>
    <div class="acts"><button class="main wide" id="fS">Αποθήκευση</button></div>`);
  each('[data-c]', (d, b) => { color = d.c; $('sheet').querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  if (o.type !== 'line') {
    const drawVars = top => {
      $('sheet').querySelectorAll('[data-crop]').forEach(b => b.setAttribute('aria-pressed', b.dataset.crop === crop));
      $('vBox').hidden = !crop; if (!crop) return;
      const mine = vars[crop], q = $('vq').value.trim(), k = plain(q), all = VARIETIES[crop];
      // όνομα που αρχίζει με την αναζήτηση πρώτα, μετά όσα την περιέχουν σε όνομα, συνώνυμο, χώρα ή λατινική γραφή
      const rank = v => { const n = plain(v.n); return n.startsWith(k) ? 0 : n.includes(k) ? 1 : plain(v.syn + ' ' + v.lat + ' ' + v.info).includes(k) ? 2 : 3; };
      const hit = k ? all.map(v => [rank(v), v]).filter(x => x[0] < 3).sort((a, b) => a[0] - b[0]).map(x => x[1]) : all.filter(v => v.foreign === foreign), LIM = 150;
      $('vSel').innerHTML = mine.map((n, i) => `<button data-rm="${i}" aria-label="Αφαίρεση: ${esc(n)}">${esc(n)}${ic(I.x)}</button>`).join('');
      $('vTab').hidden = !!k; $('vTab').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', !!+b.dataset.f === foreign); b.textContent = `${+b.dataset.f ? 'Ξένες' : 'Ελληνικές'} (${all.filter(v => v.foreign === !!+b.dataset.f).length})`; });
      $('vList').innerHTML = hit.slice(0, LIM).map(v => `<button data-v="${esc(v.n)}" aria-pressed="${mine.includes(v.n)}"><span>${esc(v.n)}${v.syn ? `<small>${esc(v.syn)}</small>` : ''}</span><em>${esc(v.info)}</em></button>`).join('')
        + (hit.length > LIM ? `<p>Εμφανίζονται ${LIM} από ${hit.length}. Γράψε το όνομα για να βρεις τις υπόλοιπες.</p>` : '')
        + (q && !all.some(v => plain(v.n) === k) ? `<button data-v="${esc(q)}"><span>Πρόσθεσε «${esc(q)}»<small>Δεν υπάρχει στη λίστα με αυτό το όνομα</small></span></button>` : '');
      if (top) $('vList').scrollTop = 0;
      each('[data-rm]', d => { mine.splice(+d.rm, 1); drawVars(); });
      each('[data-v]', d => { const i = mine.indexOf(d.v); if (i < 0) { mine.push(d.v); $('vq').value = ''; } else mine.splice(i, 1); drawVars(i < 0 && !!q); });
    };
    each('[data-crop]', d => { crop = crop === d.crop ? null : d.crop; $('vq').value = ''; foreign = false; drawVars(true); });
    each('[data-f]', d => { foreign = !!+d.f; drawVars(true); });
    each('[data-irr]', d => { irr = irr === d.irr ? null : d.irr; $('sheet').querySelectorAll('[data-irr]').forEach(b => b.setAttribute('aria-pressed', b.dataset.irr === irr)); });
    $('vq').oninput = () => drawVars(true);
    drawVars();
  }
  // Όνομα από το Κτηματολόγιο: μόνο του σε νέο χωράφι, με το κουμπί σε παλιό
  let kaek = o.kaek || null, looking = null;
  const lookup = auto => {
    const msg = $('kMsg'), btn = $('kFind'), name = $('fN'), was = name.value;
    msg.hidden = false; msg.textContent = 'Βρίσκω το ΚΑΕΚ…'; btn.disabled = true;
    looking = Kaek.find(o).then(l => {
      if (!l.length) { msg.textContent = 'Δεν υπάρχει εδώ γεωτεμάχιο στο λειτουργούν Κτηματολόγιο.'; return; }
      kaek = l[0].kaek; if (name.value === was) name.value = Kaek.name(kaek, o.id);
      const more = l.slice(1).filter(x => x.share >= .05), pc = x => `${x.kaek} (${Math.round(x.share * 100)}%)`;
      msg.textContent = more.length ? `Το χωράφι πιάνει περισσότερα ΚΑΕΚ: ${[l[0], ...more.slice(0, 4)].map(pc).join(', ')}. Μπήκε το μεγαλύτερο.` : l[0].share < .9 && o.type === 'area' ? `ΚΑΕΚ ${kaek}. Το ${Math.round((1 - l[0].share) * 100)}% του χωραφιού είναι έξω από αυτό.` : `ΚΑΕΚ ${kaek}`;
    }).catch(() => { msg.textContent = 'Το Κτηματολόγιο δεν απάντησε. Αποθήκευσε κανονικά και πάτα το κουμπί αργότερα, με ίντερνετ.'; }).finally(() => { looking = null; btn.disabled = false; });
  };
  if ($('kFind')) { $('kFind').onclick = () => lookup(); if (!o.id) lookup(); }
  const markAfm = () => { $('fAe').hidden = true; $('sheet').querySelectorAll('[data-afm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.afm === $('fA').value)); };
  each('[data-afm]', d => { $('fA').value = $('fA').value === d.afm ? '' : d.afm; markAfm(); });
  $('fA').oninput = markAfm; markAfm();
  $('fS').onclick = async () => {
    const save = $('fS');
    const afm = $('fA').value.replace(/[\s.-]/g, '');
    if (afm && !Geo.afmOk(afm)) {
      $('fAe').textContent = /^\d{9}$/.test(afm) ? 'Αυτό το ΑΦΜ δεν είναι έγκυρο. Έλεγξε τα ψηφία.' : 'Το ΑΦΜ έχει 9 ψηφία.'; $('fAe').hidden = false;
      $('fA').focus(); return $('fA').scrollIntoView({ block: 'center' });
    }
    if (looking) { save.disabled = true; save.textContent = 'Βρίσκω το ΚΑΕΚ…'; await looking; if (!save.isConnected || $('sheet').hidden) return; }
    const n = { ...o, kaek, id: o.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: $('fN').value.trim() || def, note: $('fT').value.trim(), afm: afm || null, carto: $('fK')?.value.trim() || null, crop, vars: crop ? vars[crop] : [], irr, color, at: o.at || Date.now() };
    const before = items; items = o.id ? items.map(x => x.id === o.id ? n : x) : [...items, n];
    if (!saveItems()) { items = before; return; }
    if (M) stop(); else drawSaved();
    detail(n.id);
  };
}
/* ---------- επισκέψεις ---------- */
let near = null; // θέση για ταξινόμηση της λίστας
const seenText = t => new Date(t).toLocaleString('el-GR', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// Σημειώνει ή ξεσημειώνει. after: ξαναζωγραφίζει την οθόνη που είναι ανοιχτή
function markSeen(id, after) {
  const was = items.find(x => x.id === id)?.seen, set = v => { const before = items; items = items.map(x => { if (x.id !== id) return x; const { seen, ...r } = x; return v ? { ...r, seen: v } : r; }); if (!saveItems()) { items = before; return false; } Filter.drop(id); drawSaved(); return true; };
  if (!set(was ? null : Math.floor(Date.now() / 1000) * 1000)) return;
  after(); const left = Filter.state().inC.filter(o => !o.seen).length, sh = $('sheet').firstChild;
  toast(was ? 'Βγήκε το σημάδι.' : left ? `Το είδες. Απομένουν ${left}.` : 'Το είδες. Τα είδες όλα!', () => { if (set(was) && !$('sheet').hidden && $('sheet').firstChild.textContent === sh.textContent) after(); });
}
function detail(id, reveal = true) {
  const o = items.find(x => x.id === id); if (!o) return;
  if (reveal) Filter.reveal(id); // όχι μόλις σημειωθεί: με φίλτρο «Απομένουν» φεύγει από τον χάρτη
  const a = Geo.area(o.pts), r = (k, v, c = '') => `<tr class="${c}"><td>${k}</td><td>${v}</td></tr>`;
  const rows = o.type === 'area' ? [cfg.unit, ...Object.keys(UNITS).filter(u => u !== cfg.unit)].map((u, i) => r(i ? UNITS[u][0][0].toUpperCase() + UNITS[u][0].slice(1) : 'Εμβαδόν', fArea(a, u).join(' '), i ? '' : 'top')).join('') + r('Περίμετρος', fLen(Geo.length(o.pts, true)))
    : o.type === 'line' ? r('Απόσταση', fLen(Geo.length(o.pts)), 'top') : r('Συντεταγμένες', fPt(o.pts[0]));
  sheet(o.name, `<button id="dSeen" class="${o.seen ? 'seen' : 'main'}" aria-pressed="${!!o.seen}">${ic(I.ok)}${o.seen ? 'Το είδα: ' + seenText(o.seen) : 'Το είδα'}</button><table class="vals">${rows}${o.kaek ? r('ΚΑΕΚ', esc(o.kaek)) : ''}${o.afm ? r('ΑΦΜ καλλιεργητή', esc(o.afm)) : ''}${o.carto ? r('Χαρτογραφικός κωδικός', esc(o.carto)) : ''}${o.crop ? r('Καλλιέργεια', Geo.CROPS[o.crop]) : ''}${o.vars?.length ? r(o.vars.length > 1 ? 'Ποικιλίες' : 'Ποικιλία', esc(o.vars.join(', '))) : ''}${o.irr ? r('Άρδευση', Geo.IRR[o.irr]) : ''}${o.dir != null ? r('Προσανατολισμός', dirText(o.dir)) : ''}${r('Ημερομηνία', new Date(o.at).toLocaleDateString('el-GR'))}</table>${o.note ? `<h3>Σημειώσεις</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(o.note)}</p>` : ''}
    ${native ? '' : '<div id="dPhotos" class="photos"></div>'}<div class="acts">${native ? '' : `<button id="dCam" class="wide">${ic(I.cam)}Βγάλε φωτογραφία</button><button id="dLib" class="wide">Από τις Φωτογραφίες</button>`}${o.type === 'line' ? '' : `<button id="dDir" class="wide">${ic(I.compass)}${o.dir != null ? 'Πυξίδα: νέα μέτρηση' : 'Πυξίδα: προσανατολισμός'}</button>`}<button id="dShow">Στον χάρτη</button><button id="dShape">Αλλαγή σχήματος</button><button id="dInfo">Στοιχεία και ποικιλία</button><button id="dNav">Οδηγίες</button>
    <button id="dKml">Αρχείο KML</button><button id="dGj">Αρχείο GeoJSON</button>${native ? '' : '<button id="dXl" class="wide">Excel με συντεταγμένες</button>'}<button id="dText" class="wide">Κοινοποίηση</button><button id="dDel" class="red wide">Διαγραφή</button></div>`);
  $('dSeen').onclick = () => markSeen(id, () => detail(id, false));
  $('dShow').onclick = () => { closeSheet(); fit(o.pts); };
  $('dShape').onclick = () => { start(o.type, 'tap', o.pts, o.id); fit(o.pts); };
  $('dInfo').onclick = () => form(o);
  if ($('dCam')) { $('dCam').onclick = () => Photos.take(o); $('dLib').onclick = () => Photos.fromLibrary(o); Photos.show(o, $('dPhotos')); }
  if ($('dDir')) $('dDir').onclick = () => compass(o);
  const c = Geo.centre(o.pts), url = q => `https://www.google.com/maps/search/?api=1&query=${q[0].toFixed(6)},${q[1].toFixed(6)}`;
  $('dNav').onclick = () => openUrl(`https://www.google.com/maps/dir/?api=1&destination=${c[0].toFixed(6)},${c[1].toFixed(6)}`);
  $('dText').onclick = () => shareText([o.name, o.type === 'area' ? `Εμβαδόν: ${main(o)} (${fArea(a, 'm2').join(' ')})\nΠερίμετρος: ${fLen(Geo.length(o.pts, true))}` : o.type === 'line' ? 'Απόσταση: ' + main(o) : fPt(o.pts[0]), cropText(o), o.dir != null && 'Προσανατολισμός: ' + dirText(o.dir), o.note, url(c)].filter(Boolean).join('\n'));
  $('dKml').onclick = () => shareFile(fname(o.name) + '.kml', KML, Geo.toKML([o]));
  $('dGj').onclick = () => shareFile(fname(o.name) + '.geojson', GEOJSON, Geo.toGeoJSON([o]));
  if ($('dXl')) $('dXl').onclick = () => Excel.open([o]);
  $('dDel').onclick = () => { const before = items; items = items.filter(x => x.id !== id); if (!saveItems()) { items = before; return; } closeSheet(); drawSaved(); Photos.trash(id);
    toast(`Διαγράφηκε: ${o.name}`, () => { Photos.untrash(id); items = [...items, o]; saveItems(); drawSaved(); }); };
}
/* ---------- πυξίδα ---------- */
const DIRS = ['Βόρεια', 'Βορειοανατολικά', 'Ανατολικά', 'Νοτιοανατολικά', 'Νότια', 'Νοτιοδυτικά', 'Δυτικά', 'Βορειοδυτικά'];
const dirText = d => `${DIRS[Math.round(d / 45) % 8]} (${d}°)`;
function compass(o) {
  let x = 0, y = 0, got = false, open = true, timer;
  const ticks = Array.from({ length: 24 }, (_, i) => `<path d="M0-94v${i % 6 ? 7 : 12}" transform="rotate(${i * 15})"/>`).join('');
  const save = dir => { const before = items; items = items.map(i => i.id === o.id ? { ...i, dir } : i); if (!saveItems()) { items = before; return; } stop(); detail(o.id); };
  const stop = () => { open = false; clearTimeout(timer); removeEventListener('deviceorientationabsolute', read); removeEventListener('deviceorientation', read); };
  const heading = () => Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) % 360;
  const say = t => { if (open) $('cMsg').textContent = t; };
  const HOW = 'Κράτα το κινητό οριζόντιο, με το πάνω μέρος του προς τα εκεί που βλέπει το χωράφι. Πάτα την πυξίδα για αποθήκευση.';
  function read(e) {
    // iPhone: έτοιμη ένδειξη πυξίδας. Android: γωνία alpha, μόνο όταν μετριέται από τον βορρά.
    const ios = Number.isFinite(e.webkitCompassHeading);
    if (!ios && !(e.absolute && Number.isFinite(e.alpha))) return;
    if (ios && e.webkitCompassAccuracy < 0) { if (!got) { clearTimeout(timer); say('Η πυξίδα θέλει ρύθμιση. Κούνησε το κινητό στον αέρα σε σχήμα 8.'); } return; }
    const h = ((ios ? e.webkitCompassHeading : 360 - e.alpha) + (screen.orientation?.angle ?? window.orientation ?? 0)) * Math.PI / 180;
    const k = got ? 0.2 : 1; x += k * (Math.cos(h) - x); y += k * (Math.sin(h) - y); // εξομάλυνση του τρέμουλου
    if (!got) { got = true; clearTimeout(timer); $('cDial').disabled = false; }
    const d = heading();
    $('cRose').setAttribute('transform', `rotate(${-d})`); $('cVal').textContent = dirText(d);
    say(ios && e.webkitCompassAccuracy > 20 ? `Χαμηλή ακρίβεια (±${Math.round(e.webkitCompassAccuracy)}°). Κούνησε το κινητό σε σχήμα 8 και μείνε μακριά από μέταλλα.` : HOW);
  }
  sheet('Πυξίδα', `<p id="cMsg" role="status">Περιμένω την πυξίδα…</p>
    <button id="cDial" disabled aria-label="Αποθήκευση προσανατολισμού"><svg viewBox="-110 -110 220 220" aria-hidden="true"><circle r="96" class="ring"/><g id="cRose">${ticks}<path class="n" d="M0-58 11 0h-22z"/><path class="s" d="M0 58 11 0h-22z"/>
      ${[['Β', 0], ['Α', 90], ['Ν', 180], ['Δ', 270]].map(([t, a]) => `<text y="-64" transform="rotate(${a})">${t}</text>`).join('')}</g><path class="ptr" d="M0-90-10-109h20z"/></svg></button>
    <div id="cVal">–</div>${o.dir != null ? `<div class="acts"><button id="cDel" class="red wide">Σβήσιμο αποθηκευμένου: ${dirText(o.dir)}</button></div>` : ''}`, stop);
  $('cDial').onclick = () => save(heading());
  if ($('cDel')) $('cDel').onclick = () => save(null);
  const listen = () => {
    if (!open) return;
    addEventListener('deviceorientationabsolute', read); addEventListener('deviceorientation', read);
    timer = setTimeout(() => say('Δεν βρέθηκε πυξίδα σε αυτή τη συσκευή.' + (android ? ' Αν έχει, δώσε στον Chrome άδεια για τους αισθητήρες κίνησης.' : '')), 4000);
  };
  const ask = window.DeviceOrientationEvent?.requestPermission; // iPhone και νεότεροι Chrome, μόνο μετά από πάτημα
  if (!ask) return listen();
  ask.call(DeviceOrientationEvent).then(s => s === 'granted' ? listen() : Promise.reject()).catch(() => !ios ? listen() : say('Δεν δόθηκε άδεια για την πυξίδα. Κλείσε τελείως την εφαρμογή, άνοιξέ την ξανά και πάτα «Να επιτρέπεται».'));
}
const plain = s => s.toLocaleLowerCase('el').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ').replace(/ı/g, 'i');
const cropText = o => [o.crop && Geo.CROPS[o.crop] + (o.vars?.length ? ': ' + o.vars.join(', ') : ''), o.irr && Geo.IRR[o.irr]].filter(Boolean).join(' · ');
const irrWords = { yes: ' ποτιστικό', no: ' ξηρικό' }; // όπως το λένε συνήθως, για την αναζήτηση
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const exportItems = (l, kind) => { const n = l.length === 1 ? fname(l[0].name) : `dma-${today()}`; return kind === 'kml' ? exportFile(n + '.kml', KML, Geo.toKML(l)) : exportFile(n + '.geojson', GEOJSON, Geo.toGeoJSON(l)); };
// Μαζική διαγραφή, με επιβεβαίωση και αναίρεση. back: επιστροφή στην επιλογή
function removeMany(sel, back) {
  const gone = items.filter(o => sel.has(o.id)), ids = gone.map(o => o.id), shown = new Set(Filter.state().out.map(o => o.id)), hidden = gone.filter(o => !shown.has(o.id)).length, a = gone.filter(o => o.type === 'area').reduce((s, o) => s + Geo.area(o.pts), 0), n = ids.length;
  if (!n) return;
  sheet(n === 1 ? 'Διαγραφή 1 χωραφιού;' : `Διαγραφή ${n} χωραφιών;`, `<p>${esc(gone.slice(0, 5).map(o => o.name).join(', '))}${n > 5 ? ` και άλλα ${n - 5}` : ''}${a ? ` (${fArea(a).join(' ')})` : ''}</p>
    ${hidden ? `<p class="hint bad">Από αυτά, ${hidden} δεν φαίνονται τώρα στη λίστα, γιατί τα κρύβει το φίλτρο.</p>` : ''}<p id="rPh"></p>
    <div class="acts">${native ? '' : '<button id="rBak" class="wide">Πάρε πρώτα πλήρες αντίγραφο</button>'}<button id="rNo">Άκυρο</button><button id="rYes" class="red">Διαγραφή</button></div>`);
  if (!native) Photos.count(ids).then(c => { if (c && $('rPh')) $('rPh').textContent = c === 1 ? 'Μαζί διαγράφεται και 1 φωτογραφία.' : `Μαζί διαγράφονται και ${c} φωτογραφίες.`; }).catch(() => {});
  if ($('rBak')) $('rBak').onclick = Backup.make;
  $('rNo').onclick = back;
  $('rYes').onclick = () => {
    const before = items; items = items.filter(o => !sel.has(o.id)); if (!saveItems()) { items = before; return; }
    Photos.trash(...ids); closeSheet(); drawSaved();
    toast(n === 1 ? 'Διαγράφηκε 1 χωράφι.' : `Διαγράφηκαν ${n} χωράφια.`, () => {
      const now = items, back = gone.filter(o => !now.some(x => x.id === o.id)); items = [...now, ...back]; if (!saveItems()) { items = now; return; }
      Photos.untrash(...ids); drawSaved();
    }, 15000);
  };
}
function list(picking = false, sel = new Set()) {
  let shown = [];
  sheet(picking ? 'Επιλογή χωραφιών' : 'Τα χωράφια μου', items.length ? `${picking ? '' : `<p>Σύνολο έκτασης: <b id="lTot"></b></p>`}
    <div class="acts" style="margin:0 0 10px">${picking ? '<button id="lAll">Όλα</button><button id="lBack">Πίσω στη λίστα</button>' : '<button id="lPick" class="wide">Επιλογή για εξαγωγή ή διαγραφή</button>'}</div>
    <div class="row" id="lFr"><button id="lFil"></button><button id="lFx" aria-label="Καθάρισμα φίλτρου">${ic(I.x)}</button></div>
    <div class="chips" id="lSee">${['all', 'todo', 'seen'].map(k => `<button data-see="${k}"></button>`).join('')}</div>${picking ? '' : '<div class="chips" id="lMore"><button id="lNear">Πρώτα τα κοντινά</button><button id="lNew">Νέος γύρος</button></div>'}
    ${items.length > 6 ? '<input class="f" id="lq" type="search" placeholder="Αναζήτηση: όνομα, ΑΦΜ, κωδικός, ποικιλία" aria-label="Αναζήτηση">' : ''}<div id="lst"></div>
    ${picking ? '<div id="lbar"><p id="lsum" aria-live="polite"></p><div class="row"><button id="lKml">KML</button><button id="lGj" class="main">GeoJSON</button>' + (native ? '' : '<button id="lXl">Excel</button>') + '</div><button id="lDel" class="red">Διαγραφή επιλεγμένων</button></div>' : ''}`
    : '<p>Δεν έχεις αποθηκεύσει τίποτα ακόμη. Πάτησε «Νέα μέτρηση» για να ξεκινήσεις, ή φέρε αρχείο KML από τις Ρυθμίσεις.</p>');
  if (!items.length) return;
  const mark = () => {
    $('lst').querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-checked', sel.has(b.dataset.id)));
    const l = items.filter(o => sel.has(o.id)), a = l.filter(o => o.type === 'area').reduce((s, o) => s + Geo.area(o.pts), 0);
    $('lsum').textContent = l.length ? `Επιλεγμένα: ${l.length}${a ? ` (${fArea(a).join(' ')})` : ''}` : 'Πάτησε όσα θέλεις να εξάγεις ή να διαγράψεις.';
    $('lDel').disabled = $('lKml').disabled = $('lGj').disabled = !l.length; if ($('lXl')) $('lXl').disabled = !l.length;
    $('lst').querySelectorAll('[data-g]').forEach(b => { const g = shown.filter(o => (o.afm || '') === b.dataset.g); b.setAttribute('aria-checked', g.every(o => sel.has(o.id)) ? 'true' : g.some(o => sel.has(o.id)) ? 'mixed' : 'false'); });
    $('lAll').textContent = shown.length && shown.every(o => sel.has(o.id)) ? 'Κανένα' : 'Όλα'; $('lAll').disabled = !shown.length;
  };
  const fill = (q = $('lq')?.value || '') => {
    const F = Filter.state(), see = F.see, n = F.inC.length, nSeen = F.inC.filter(o => o.seen).length, on = F.afm.length + F.crop.length > 0, me = pos?.q || near, far = new Map(near && me ? items.map(o => [o.id, Geo.dist(me, Geo.centre(o.pts))]) : []);
    $('lSee').querySelectorAll('button').forEach(b => { const k = b.dataset.see; b.textContent = { all: `Όλα (${n})`, todo: `Απομένουν (${n - nSeen})`, seen: `Τα είδα (${nSeen})` }[k]; b.setAttribute('aria-pressed', k === see); });
    $('lFil').innerHTML = `${ic(I.filter)}<span>${on ? esc(Filter.label({ ...F, see: 'all' })) : 'Φίλτρο: ΑΦΜ, καλλιέργεια'}</span>`; $('lFil').classList.toggle('on', on); $('lFx').hidden = !on;
    if (!picking) { $('lTot').textContent = fArea(F.out.filter(o => o.type === 'area').reduce((s, o) => s + Geo.area(o.pts), 0)).join(' '); $('lNew').hidden = !nSeen; $('lNear').setAttribute('aria-pressed', !!near); }
    shown = [...F.out].sort((a, b) => far.size ? far.get(a.id) - far.get(b.id) : b.at - a.at).filter(o => plain(o.name + ' ' + (o.kaek || '') + ' ' + (o.carto || '') + ' ' + o.note + ' ' + (o.afm || '') + ' ' + cropText(o) + (irrWords[o.irr] || '') + (o.dir != null ? ' ' + dirText(o.dir) : '')).includes(plain(q)));
    // ομάδες ανά ΑΦΜ: πρώτα όποια έχει την πιο πρόσφατη μέτρηση, τελευταία όσα δεν έχουν ΑΦΜ
    const keys = [...new Set(shown.map(o => o.afm || ''))].sort((a, b) => !a - !b), tick = `<em>${ic('<path d="m5 12 5 5 9-10"/>')}</em>`;
    const head = k => {
      const g = shown.filter(o => (o.afm || '') === k), a = g.filter(o => o.type === 'area').reduce((s, o) => s + Geo.area(o.pts), 0), t = picking ? 'button' : 'div';
      return `<${t} class="item grp" ${picking ? `role="checkbox" data-g="${esc(k)}"` : ''}>${picking ? tick : ''}<span>${k ? 'ΑΦΜ ' + esc(k) : 'Χωρίς ΑΦΜ'}<small>${g.length === 1 ? '1 μέτρηση' : g.length + ' μετρήσεις'}</small></span>${a ? `<strong>${fArea(a).join(' ')}</strong>` : ''}</${t}>`;
    };
    const sub = o => [far.size && fLen(far.get(o.id)), far.size && o.afm && 'ΑΦΜ ' + o.afm, // με σειρά απόστασης δεν μπαίνουν ομάδες
      cropText(o) || new Date(o.at).toLocaleDateString('el-GR')].filter(Boolean).join(' · ');
    const row = o => `<div class="ln"><button class="item" ${picking ? 'role="checkbox" aria-checked="false"' : ''} data-id="${esc(o.id)}">${picking ? tick : ''}<i style="background:${esc(o.color)};box-shadow:0 0 0 1px #0003"></i><span>${esc(o.name)}<small>${esc(sub(o))}</small></span><strong>${main(o)}</strong></button>${picking ? (o.seen ? `<span class="ok" aria-label="Το είδα">${ic(I.ok)}</span>` : '') : `<button class="ok" data-s="${esc(o.id)}" aria-pressed="${!!o.seen}" aria-label="Το είδα: ${esc(o.name)}">${ic(I.ok)}</button>`}</div>`;
    $('lst').innerHTML = (far.size ? shown.map(row) : keys.map(k => (items.some(o => o.afm) ? head(k) : '') + shown.filter(o => (o.afm || '') === k).map(row).join(''))).join('') || `<p>${q ? (on || see !== 'all' ? 'Κανένα αποτέλεσμα με αυτό το φίλτρο.' : 'Κανένα αποτέλεσμα.') : see === 'todo' ? 'Τα είδες όλα.' : 'Δεν έχεις σημειώσει κανένα ακόμη. Πάτα το ✓ δίπλα σε ένα χωράφι.'}</p>`;
    each('[data-s]', d => markSeen(d.s, () => { if ($('lst')) fill(); }));
    each('[data-g]', d => { const g = shown.filter(o => (o.afm || '') === d.g), all = g.every(o => sel.has(o.id)); g.forEach(o => all ? sel.delete(o.id) : sel.add(o.id)); mark(); });
    each('[data-id]', d => {
      if (picking) { if (!sel.delete(d.id)) sel.add(d.id); return mark(); }
      const o = items.find(x => x.id === d.id); fit(o.pts); detail(o.id);
    });
    if (picking) mark();
  };
  if (picking) {
    $('lAll').onclick = () => { const all = shown.every(o => sel.has(o.id)); shown.forEach(o => all ? sel.delete(o.id) : sel.add(o.id)); mark(); };
    $('lBack').onclick = () => list();
    const out = k => () => exportItems(items.filter(o => sel.has(o.id)), k);
    $('lDel').onclick = () => removeMany(sel, () => list(true, sel));
    $('lKml').onclick = out('kml'); $('lGj').onclick = out('geojson'); if ($('lXl')) $('lXl').onclick = () => Excel.open(items.filter(o => sel.has(o.id)));
  } else {
    $('lPick').onclick = () => list(true);
    $('lNear').onclick = () => {
      if (near) { near = null; return fill(); }
      const b = $('lNear'), done = q => { near = q; if (b.isConnected) { b.textContent = 'Πρώτα τα κοντινά'; b.disabled = false; fill(); } };
      if (pos) return done(pos.q);
      b.disabled = true; b.textContent = 'Βρίσκω τη θέση σου…';
      navigator.geolocation.getCurrentPosition(p => done([p.coords.latitude, p.coords.longitude]), e => { done(null); toast(e.code === 1 ? 'Δεν δόθηκε άδεια τοποθεσίας. Δώσε την από τις ρυθμίσεις του κινητού.' : 'Δεν βρέθηκε η θέση σου. Δοκίμασε σε ανοιχτό χώρο.'); }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 });
    };
    $('lNew').onclick = () => {
      const marks = new Map(Filter.state().inC.filter(o => o.seen).map(o => [o.id, o.seen])), before = items; items = items.map(o => { if (!marks.has(o.id)) return o; const { seen, ...r } = o; return r; }); if (!saveItems()) { items = before; return; }
      Filter.setSee('all'); fill(); toast(`Νέος γύρος: καθάρισαν ${marks.size} σημάδια.`, () => { items = items.map(o => marks.has(o.id) && !o.seen ? { ...o, seen: marks.get(o.id) } : o); saveItems(); drawSaved(); if ($('lNew') && !$('sheet').hidden) fill(); });
    };
  }
  each('[data-see]', d => { Filter.setSee(d.see); fill(); });
  $('lFil').onclick = () => Filter.open(() => list(picking, sel)); $('lFx').onclick = () => { cfg.fAfm = []; cfg.fCrop = []; Filter.setSee(cfg.fSee); fill(); };
  fill(); if ($('lq')) $('lq').oninput = () => fill();
}
$('bList').onclick = () => list();
$('bSet').onclick = function settings() {
  const chips = (k, l) => `<div class="chips">${l.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${cfg[k] === v}">${t}</button>`).join('')}</div>`;
  const off = items.length ? '' : 'disabled';
  sheet('Ρυθμίσεις', `${installer ? '<button id="sIns" class="main" style="width:100%">Εγκατάσταση στο κινητό</button>' : ''}<h3>Μονάδα εμβαδού</h3>${chips('unit', Object.entries(UNITS).map(([k, u]) => [k, u[0][0].toUpperCase() + u[0].slice(1)]))}
    <h3>Εμφάνιση</h3>${chips('theme', [['dark', 'Σκούρο'], ['light', 'Ανοιχτό'], ['auto', 'Όπως το κινητό']])}
    <h3>Χάρτης</h3>${chips('base', [['sat', 'Δορυφορικός'], ['osm', 'Δρόμοι']])}
    <h3>Αρχεία και αντίγραφο ασφαλείας</h3><div class="acts" style="margin:0">${native ? '' : `<button id="sBak" class="main wide" ${off}>Πλήρες αντίγραφο με φωτογραφίες</button>`}<button id="sImp" class="wide">Εισαγωγή ή επαναφορά από αρχείο</button><button id="sKml" ${off}>Όλα σε KML</button><button id="sGj" ${off}>Όλα σε GeoJSON</button>${native ? '' : `<button id="sXl" class="wide" ${off}>Όλα σε Excel, ανά ΑΦΜ</button>`}</div>
    <p>Τα χωράφια και οι φωτογραφίες μένουν μόνο στο κινητό σου. Αν σβήσεις την εφαρμογή, χάνονται, οπότε κράτα πλήρες αντίγραφο. Τα αρχεία KML και GeoJSON δεν έχουν φωτογραφίες.</p>
    <h3>DMA</h3><p>DAOK Measurement App</p>
    <h3>Ακρίβεια</h3><p>Το GPS του κινητού έχει συνήθως απόκλιση λίγων μέτρων. Οι μετρήσεις είναι ενδεικτικές και δεν αντικαθιστούν τοπογραφικό διάγραμμα.</p>
    <h3>Κτηματολόγιο</h3><p>Τα όρια και τα ΚΑΕΚ είναι του λειτουργούντος Κτηματολογίου. Πηγή δεδομένων: Ν.Π.Δ.Δ. Ελληνικό Κτηματολόγιο. Είναι για ενημέρωση και δεν έχουν νομική ισχύ.</p>
    <h3>Πηγές ποικιλιών</h3><p>Ελληνικές αμπέλου: Εθνικός Κατάλογος (ΦΕΚ 1196/Β/2022, 2265/Β/2025). Ελληνικές ελιάς: Γεωπονικό Πανεπιστήμιο Αθηνών. Ξένες: τα ίδια ΦΕΚ, Διεθνές Συμβούλιο Ελαιοκομίας, Wikipedia (CC BY-SA 4.0), Wikidata.</p>`);
  each('[data-k]', d => { if (d.k === 'base') { setBase(d.v); Kaek.draw(); } else if (d.k === 'theme') { cfg.theme = d.v; saveCfg(); setTheme(); Kaek.draw(); } else { cfg.unit = d.v; saveCfg(); drawSaved(); } settings(); });
  if ($('sBak')) $('sBak').onclick = Backup.make;
  if ($('sIns')) $('sIns').onclick = install;
  $('sImp').onclick = () => $('file').click();
  $('sKml').onclick = () => exportItems(items, 'kml');
  if ($('sXl')) $('sXl').onclick = () => Excel.open(items);
  $('sGj').onclick = () => exportItems(items, 'geojson');
};
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    if (await f.slice(0, 2).text() === 'PK') return await Backup.open(f);
    const r = Geo.parse(await f.text()); if (!r.items.length) throw Error('empty');
    Import.open(r);
  } catch (err) { closeSheet(); toast(err.message === 'crs' ? 'Το αρχείο έχει άλλο σύστημα συντεταγμένων. Αποθήκευσέ το σε WGS84 (EPSG:4326) ή ΕΓΣΑ87 (EPSG:2100).' : err.message === 'newer' ? 'Το αντίγραφο είναι από νεότερη έκδοση. Άνοιξε την εφαρμογή με ίντερνετ, κλείσε την τελείως και δοκίμασε ξανά.' : err.message === 'cut' || err.message === 'crc' ? 'Το αντίγραφο είναι κομμένο ή χαλασμένο. Δοκίμασε να το αντιγράψεις ξανά.' : err.message === 'kmz' ? 'Αυτό το αρχείο δεν είναι αντίγραφο της DMA. Αν είναι KMZ, αποθήκευσέ το ως KML.' : 'Το αρχείο δεν διαβάστηκε. Χρειάζεται αντίγραφο της DMA, KML ή GeoJSON.'); }
  finally { e.target.value = ''; }
};

/* ---------- έξοδος προς το κινητό ---------- */
// Κρατά την οθόνη ανοιχτή όσο μετρά το GPS. Το σύστημα αφήνει το κλείδωμα όταν κρύβεται η σελίδα, οπότε το ξαναζητά.
let wake = null, wakeOn = false, asking = false;
async function keepOn(on) {
  wakeOn = on;
  if (native) return native.keepOn(on);
  if (!on) { const w = wake; wake = null; return w?.release().catch(() => {}); }
  if (asking || (wake && !wake.released) || !navigator.wakeLock || document.hidden) return;
  asking = true;
  try { const w = await navigator.wakeLock.request('screen'); if (wakeOn) wake = w; else w.release(); } catch {} finally { asking = false; }
}
document.addEventListener('visibilitychange', () => { if (wakeOn) keepOn(true); });
const KML = 'application/vnd.google-earth.kml+xml', GEOJSON = 'application/geo+json', fname = s => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').slice(0, 60) || 'metrisi';
function saveFile(name, mime, text) {
  if (native) return native.saveFile(name, mime, text);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  if (android) toast(`Αποθηκεύτηκε στις Λήψεις: ${name}`);
}
const shareFile = async (n, m, t) => {
  if (native) return native.shareFile(n, m, t);
  const files = [new File([t], n, { type: m })];
  if (!navigator.canShare?.({ files })) return saveFile(n, m, t);
  try { await navigator.share({ files }); } catch (e) { if (e.name !== 'AbortError') saveFile(n, m, t); }
};
const touch = matchMedia('(pointer:coarse)').matches, exportFile = (n, m, t) => (native || !touch ? saveFile : shareFile)(n, m, t);
const shareText = async t => { if (native) return native.shareText(t); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Αντιγράφηκε.'); } } catch {} };
const openUrl = u => native ? native.openUrl(u) : window.open(u, '_blank');

/* ---------- αναζήτηση ---------- */
$('search').onsubmit = async e => {
  e.preventDefault(); const q = $('q').value.trim(), R = $('results'); if (!q) return; $('q').blur();
  const c = Geo.coords(q); if (c) { R.hidden = true; map.setView(c, 17); return; }
  R.hidden = false; R.innerHTML = '<p>Αναζήτηση…</p>';
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=el&q=' + encodeURIComponent(q)); if (!r.ok) throw 0;
    const l = await r.json();
    R.innerHTML = l.map((x, i) => `<button data-i="${i}">${esc(x.display_name)}</button>`).join('') || '<p>Δεν βρέθηκε. Δοκίμασε και τον νομό, π.χ. «Άνω Μέρος, Αρκαδία».</p>';
    R.querySelectorAll('button').forEach(b => b.onclick = () => { R.hidden = true; const p = l[b.dataset.i]; map.setView([+p.lat, +p.lon], 15); });
  } catch { R.innerHTML = '<p>Η αναζήτηση δεν δουλεύει αυτή τη στιγμή. Έλεγξε το ίντερνετ.</p>'; }
};

/* ---------- μηνύματα, πίσω, εκκίνηση ---------- */
let tt;
function toast(t, undo, ms = 6000) {
  const [s, b] = $('toast').children; s.textContent = t; b.hidden = !undo; b.onclick = () => { $('toast').hidden = true; undo(); };
  $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, ms);
}
window.onBack = () => { // true: το χειρίστηκε η σελίδα
  if (!$('sheet').hidden) closeSheet(); else if (!$('results').hidden) $('results').hidden = true; else if (M) cancel(); else return false;
  return true;
};
// Κουμπί «Πίσω» του Android: κλείνει ό,τι είναι ανοιχτό αντί να βγαίνει από την εφαρμογή. Ο φύλακας μπαίνει με άγγιγμα, αλλιώς ο Chrome τον αγνοεί.
if (android) {
  let armed = false; const arm = () => { if (!armed) { armed = true; history.pushState({ dma: 1 }, ''); } };
  addEventListener('click', arm, true);
  addEventListener('popstate', () => { armed = false; if (window.onBack()) arm(); else toast('Πάτα ξανά «Πίσω» για έξοδο.'); });
}
$('iBar').onclick = e => { if (e.target.closest('i')) { cfg.noInstall = true; saveCfg(); showInstall(); } else install(); };
$('bLayer').onclick = () => { setBase(cfg.base === 'sat' ? 'osm' : 'sat'); Kaek.draw(); };
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { setTheme(); Kaek.draw(); });
$('bFilter').onclick = () => Filter.open(); $('fBar').onclick = e => e.target.closest('i') ? Filter.clear() : Filter.open();
$('bKaek').onclick = Kaek.toggle; Kaek.button();
setBase(cfg.base); drawSaved(); Kaek.draw();
Photos.purge();
const d = load('draft', null);
if (d && d.pts?.length) { start(d.type, d.mode, d.pts, d.editId); fit(d.pts); toast('Συνεχίζεις τη μέτρηση που είχες αφήσει.'); }
if (!native && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js');
