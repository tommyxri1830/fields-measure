// Γεωτεμάχια του λειτουργούντος Κτηματολογίου: layer στον χάρτη και εύρεση ΚΑΕΚ για ένα χωράφι.
// Η ίδια υπηρεσία τροφοδοτεί τον επίσημο χάρτη maps.ktimatologio.gr. Μόνο ανάγνωση, χωρίς νομική ισχύ.
const Kaek = (() => {
  const URL_ = 'https://services-eu1.arcgis.com/40tFGWzosjaLJpmn/arcgis/rest/services/GEOTEMAXIA_LEITOURGOUN_ON_gdb/FeatureServer/0/query';
  const ask = async (p, ms) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(URL_, { method: 'POST', signal: c.signal, body: new URLSearchParams({ where: '1=1', inSR: 4326, outSR: 4326, spatialRel: 'esriSpatialRelIntersects', outFields: 'OBJECTID,KAEK', geometryPrecision: 7, f: 'geojson', ...p }) });
      const j = await r.json(); if (!j.features) throw Error(j.error?.message || 'kaek');
      return j.features.filter(f => f.geometry && f.properties.KAEK);
    } finally { clearTimeout(t); }
  };
  const polys = g => g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  const inRings = (x, y, rings) => {
    let s = false;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) s = !s;
    return s;
  };
  // Σημεία σε πλέγμα μέσα στο σχήμα, για να μετρηθεί πόσο πέφτει σε κάθε γεωτεμάχιο
  const samples = pts => {
    const ring = [pts.map(q => [q[1], q[0]])], xs = pts.map(q => q[1]), ys = pts.map(q => q[0]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, out = [];
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const x = x0 + w * (i + .5) / 40, y = y0 + h * (j + .5) / 40; if (inRings(x, y, ring)) out.push([x, y]); }
    return out;
  };
  // [{kaek, share}], πρώτο αυτό που έχει το μεγαλύτερο μέρος του χωραφιού. Κενό: εκτός λειτουργούντος Κτηματολογίου.
  const find = async o => {
    const area = o.type === 'area', ring = o.pts.map(q => [q[1], q[0]]);
    const fs = await ask(area ? { geometryType: 'esriGeometryPolygon', geometry: JSON.stringify({ rings: [[...ring, ring[0]]], spatialReference: { wkid: 4326 } }) } : { geometryType: 'esriGeometryPoint', geometry: ring[0].join(',') }, 8000);
    const s = area ? samples(o.pts) : [ring[0]], by = {};
    for (const f of fs) { const n = s.filter(q => polys(f.geometry).some(r => inRings(q[0], q[1], r))).length; if (n) by[f.properties.KAEK] = (by[f.properties.KAEK] || 0) + n / s.length; }
    return Object.entries(by).map(([kaek, share]) => ({ kaek, share })).sort((a, b) => b.share - a.share);
  };
  // ΚΑΕΚ/0, ΚΑΕΚ/1, ΚΑΕΚ/2…: ο πρώτος αριθμός που δεν έχει άλλο χωράφι
  const name = (kaek, id, list = items) => { const used = new Set(list.filter(x => x.id !== id).map(x => x.name)); let n = 0; while (used.has(`${kaek}/${n}`)) n++; return `${kaek}/${n}`; };

  /* ---------- layer ---------- */
  const MIN = 16, Z = 16, cells = new Map(); // ο χάρτης φορτώνει κατά τετράγωνα ~470 μ.
  let layer, labels, drawn = '', run = 0;
  const tile = (lat, lng) => { const n = 2 ** Z, r = lat * Math.PI / 180; return [Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n)]; };
  const box = (x, y) => { const n = 2 ** Z, la = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI; return [x / n * 360 - 180, la(y + 1), (x + 1) / n * 360 - 180, la(y)].join(','); };
  const cell = k => {
    if (cells.has(k)) { const v = cells.get(k); cells.delete(k); cells.set(k, v); return v; }
    const p = ask({ geometryType: 'esriGeometryEnvelope', geometry: box(...k.split('/').map(Number)), resultRecordCount: 2000 }, 20000).catch(() => { cells.delete(k); return null; });
    cells.set(k, p); while (cells.size > 60) cells.delete(cells.keys().next().value);
    return p;
  };
  async function draw() {
    const me = ++run;
    if (!layer) {
      const pane = map.createPane('kaek'); pane.style.zIndex = 350; pane.style.pointerEvents = 'none';
      layer = L.geoJSON(null, { interactive: false, pane: 'kaek', renderer: L.canvas({ pane: 'kaek', padding: .3 }), attribution: 'Γεωτεμάχια: Ν.Π.Δ.Δ. Ελληνικό Κτηματολόγιο' });
      labels = L.layerGroup();
    }
    if (!cfg.kaek || map.getZoom() < MIN) { layer.remove(); labels.remove(); return; }
    layer.addTo(map); labels.addTo(map);
    const b = map.getBounds(), [x0, y0] = tile(b.getNorth(), b.getWest()), [x1, y1] = tile(b.getSouth(), b.getEast()), ks = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) ks.push(`${x}/${y}`);
    const got = new Map();
    await Promise.all(ks.map(async k => { const fs = await cell(k); if (fs) got.set(k, fs); }));
    if (me !== run) return;
    const all = new Map(); for (const fs of got.values()) for (const f of fs) all.set(f.properties.OBJECTID, f);
    const line = cfg.base === 'sat' || document.documentElement.dataset.theme === 'dark' ? '#4df3ff' : '#0b5cad', key = line + [...got.keys()].sort().join();
    if (key !== drawn) { drawn = key; layer.clearLayers(); layer.options.style = { color: line, weight: 1.3, fill: false }; layer.addData([...all.values()]); }
    labels.clearLayers(); let n = 0;
    if (map.getZoom() >= 17) for (const f of all.values()) for (const [r] of polys(f.geometry)) {
      const xs = r.map(q => q[0]), ys = r.map(q => q[1]), a = map.latLngToContainerPoint([Math.max(...ys), Math.min(...xs)]), c = map.latLngToContainerPoint([Math.min(...ys), Math.max(...xs)]);
      if (c.x - a.x < 100 || c.y - a.y < 26 || n >= 60) continue;
      const q = Geo.centre(r.slice(0, -1).map(v => [v[1], v[0]])); if (!b.contains(q)) continue;
      n++; L.marker(q, { interactive: false, pane: 'kaek', icon: icon('kk', 0, `<span>${esc(f.properties.KAEK)}</span>`) }).addTo(labels);
    }
    return got.size === ks.length;
  }
  const toggle = async () => {
    cfg.kaek = !cfg.kaek; saveCfg(); button();
    if (cfg.kaek && map.getZoom() < MIN) toast('Πλησίασε περισσότερο τον χάρτη για να φανούν τα γεωτεμάχια.');
    if (await draw() === false) toast('Τα γεωτεμάχια δεν φόρτωσαν. Έλεγξε το ίντερνετ.');
  };
  const button = () => { $('bKaek').classList.toggle('on', cfg.kaek); $('bKaek').setAttribute('aria-pressed', cfg.kaek); };
  return { find, name, draw, toggle, button };
})();
