// Υπολογισμοί πάνω στο ελλειψοειδές WGS84 και ανάγνωση/εγγραφή αρχείων. pts = [[lat,lng],…]
const Geo = (() => {
  const W = geodesic.Geodesic.WGS84;
  const dist = (a, b) => W.Inverse(a[0], a[1], b[0], b[1], geodesic.Geodesic.DISTANCE).s12;
  const length = (p, closed) => {
    let s = 0;
    for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]);
    return closed && p.length > 2 ? s + dist(p[p.length - 1], p[0]) : s;
  };
  const area = p => {
    if (p.length < 3) return 0;
    const g = W.Polygon(false);
    p.forEach(q => g.AddPoint(q[0], q[1]));
    return Math.abs(g.Compute(false, true).area);
  };
  const side = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]));
  const crosses = p => {
    const n = p.length;
    if (n < 4 || n > 1500) return false;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
    return false;
  };
  const centre = p => {
    if (p.length < 3) return p[Math.floor(p.length / 2)];
    const [oy, ox] = p[0]; let s = 0, x = 0, y = 0;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], ax = a[1] - ox, ay = a[0] - oy, bx = b[1] - ox, by = b[0] - oy, c = ax * by - bx * ay;
      s += c; x += (ax + bx) * c; y += (ay + by) * c;
    });
    return Math.abs(s) < 1e-16 ? p[0] : [oy + y / (3 * s), ox + x / (3 * s)];
  };
  const ok = q => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180;
  // WGS84 → ΕΓΣΑ87 (EPSG:2100): μετάθεση datum και εγκάρσια μερκατορική (κεντρικός 24°, κ=0.9996). null έξω από την Ελλάδα.
  const egsa = q => {
    if (q[0] < 34 || q[0] > 42.5 || q[1] < 18.5 || q[1] > 30) return null;
    const R = Math.PI / 180, a = 6378137, fw = 1 / 298.257223563, ew = fw * (2 - fw), f = 1 / 298.257222101, e = f * (2 - f), { sin, cos, tan } = Math;
    const N0 = a / Math.sqrt(1 - ew * sin(q[0] * R) ** 2);
    const X = N0 * cos(q[0] * R) * cos(q[1] * R) + 199.87, Y = N0 * cos(q[0] * R) * sin(q[1] * R) - 74.79, Z = N0 * (1 - ew) * sin(q[0] * R) - 246.62;
    const p = Math.hypot(X, Y); let u = Math.atan2(Z, p * (1 - e));
    for (let i = 0; i < 5; i++) u = Math.atan2(Z + e * a / Math.sqrt(1 - e * sin(u) ** 2) * sin(u), p);
    const N = a / Math.sqrt(1 - e * sin(u) ** 2), T = tan(u) ** 2, h = e / (1 - e), C = h * cos(u) ** 2, A = (Math.atan2(Y, X) - 24 * R) * cos(u);
    const M = a * ((1 - e / 4 - 3 * e * e / 64 - 5 * e ** 3 / 256) * u - (3 * e / 8 + 3 * e * e / 32 + 45 * e ** 3 / 1024) * sin(2 * u) + (15 * e * e / 256 + 45 * e ** 3 / 1024) * sin(4 * u) - 35 * e ** 3 / 3072 * sin(6 * u));
    return [500000 + 0.9996 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * h) * A ** 5 / 120),
      0.9996 * (M + N * tan(u) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * h) * A ** 6 / 720))];
  };
  // Το αντίστροφο: από Ε, Ν σε WGS84, με διαδοχικές διορθώσεις πάνω στην egsa. null εκτός Ελλάδας.
  const fromEgsa = (E, N) => {
    if (!(E > 50000 && E < 1100000 && N > 3750000 && N < 4700000)) return null;
    let la = N / 111000, lo = 24 + (E - 500000) / (111320 * Math.cos(la * Math.PI / 180));
    for (let i = 0; i < 12; i++) {
      const q = egsa([la, lo]); if (!q) return null;
      const dE = E - q[0], dN = N - q[1]; la += dN / 111000; lo += dE / (111320 * Math.cos(la * Math.PI / 180));
      if (Math.abs(dE) + Math.abs(dN) < 1e-4) return [la, lo];
    }
    return null;
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const open = p => { // αφαιρεί το τελευταίο σημείο όταν επαναλαμβάνει το πρώτο
    const a = p[0], b = p[p.length - 1];
    return p.length > 3 && a[0] === b[0] && a[1] === b[1] ? p.slice(0, -1) : p;
  };
  // καλλιέργεια: crop = 'olive' | 'vine', vars = ονόματα ποικιλιών. Στα αρχεία γράφονται με ελληνικά ονόματα.
  const CROPS = { olive: 'Ελιά', vine: 'Αμπέλι' };
  // άρδευση: irr = 'yes' | 'no', λείπει όταν δεν έχει δηλωθεί
  const IRR = { yes: 'Αρδευόμενο', no: 'Μη αρδευόμενο' };
  // ΑΦΜ: 9 ψηφία, το τελευταίο είναι ψηφίο ελέγχου
  const afmOk = s => /^\d{9}$/.test(s) && s !== '000000000' && [...s.slice(0, 8)].reduce((t, c, i) => t + c * 2 ** (8 - i), 0) % 11 % 10 === +s[8];
  // επίσκεψη: seen = χρόνος που σημειώθηκε «Το είδα». Στα αρχεία: visited, τοπική ώρα
  const local = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const visit = s => { const m = String(s ?? '').match(/^(\d{4})[-/](\d\d)[-/](\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?/); return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime() : null; };
  const cropOut = o => ({ ...(o.seen ? { visited: local(o.seen) } : {}), ...(o.kaek ? { kaek: o.kaek } : {}), ...(o.afm ? { afm: o.afm } : {}), ...(o.carto ? { cartographic_code: o.carto } : {}), ...(o.crop ? { crop: CROPS[o.crop], variety: (o.vars || []).join('; ') } : {}), ...(o.irr ? { irrigation: IRR[o.irr] } : {}), ...(o.dir != null ? { orientation: o.dir } : {}) }); // μοίρες πυξίδας, 0 = μαγνητικός βορράς
  const cropIn = p => {
    const crop = Object.keys(CROPS).find(k => k === p.crop || CROPS[k] === p.crop);
    const irr = Object.keys(IRR).find(k => IRR[k] === p.irrigation);
    const d = String(p.orientation ?? '').trim(), dir = d && Number(d) >= 0 && Number(d) <= 360 ? Math.round(Number(d)) % 360 : null;
    const afm = String(p.afm ?? '').trim().padStart(9, '0'); // κάποια προγράμματα κόβουν το αρχικό μηδέν
    const kaek = String(p.kaek ?? '').trim().slice(0, 30);
    const seen = visit(p.visited), carto = String(p.cartographic_code ?? '').trim().slice(0, 40);
    return { ...(carto ? { carto } : {}), ...(seen ? { seen } : {}), ...(kaek ? { kaek } : {}), ...(afmOk(afm) ? { afm } : {}), ...(dir != null ? { dir } : {}), ...(crop ? { crop, vars: String(p.variety || '').split(';').map(s => s.trim().slice(0, 80)).filter(Boolean) } : {}), ...(irr ? { irr } : {}) };
  };
  const toGeoJSON = items => JSON.stringify({ type: 'FeatureCollection', features: items.map(o => {
    const c = o.pts.map(q => [q[1], q[0]]);
    return { type: 'Feature', properties: { name: o.name, note: o.note, ...cropOut(o), color: o.color, at: o.at },
      geometry: o.type === 'area' ? { type: 'Polygon', coordinates: [[...c, c[0]]] }
        : o.type === 'line' ? { type: 'LineString', coordinates: c } : { type: 'Point', coordinates: c[0] } };
  }) }, null, 1);
  const toKML = items => '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>DMA</name>\n' + items.map(o => {
    const c = o.pts.map(q => q[1].toFixed(8) + ',' + q[0].toFixed(8) + ',0'), h = o.color.slice(1), k = h.slice(4) + h.slice(2, 4) + h.slice(0, 2);
    const g = o.type === 'area' ? `<Polygon><outerBoundaryIs><LinearRing><coordinates>${[...c, c[0]].join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`
      : o.type === 'line' ? `<LineString><tessellate>1</tessellate><coordinates>${c.join(' ')}</coordinates></LineString>` : `<Point><coordinates>${c[0]}</coordinates></Point>`;
    return `<Placemark><name>${esc(o.name)}</name><description>${esc(o.note)}</description><Style><LineStyle><color>ff${k}</color><width>3</width></LineStyle><PolyStyle><color>55${k}</color></PolyStyle></Style>${o.kaek || o.carto || o.afm || o.crop || o.irr || o.dir != null || o.seen ? `<ExtendedData>${Object.entries(cropOut(o)).map(([k, v]) => `<Data name="${k}"><value>${esc(v)}</value></Data>`).join('')}</ExtendedData>` : ''}${g}</Placemark>`;
  }).join('\n') + '\n</Document></kml>';
  // Επιστρέφει {items, holes}: οι εσωτερικές τρύπες πολυγώνων δεν υποστηρίζονται και μετριούνται για προειδοποίηση
  const parse = text => {
    const items = [], raws = []; let holes = 0, egsaN = 0, skipped = 0; // raws: όλα τα πεδία του αρχείου, για την αντιστοίχιση
    const add = (type, pts, p, raw = p) => {
      if (!pts.every(ok)) { const m = pts.map(q => fromEgsa(q[1], q[0])); if (pts.length && m.every(Boolean)) { pts = m; egsaN++; } }
      pts = type === 'area' ? open(pts) : pts;
      if (pts.length >= { area: 3, line: 2, point: 1 }[type] && pts.every(ok)) { raws.push(raw); items.push({ type, pts, name: String(p.name || ''), note: String(p.note || p.description || ''), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : null, at: Number(p.at) || Date.now(), ...cropIn(p) }); } else skipped++;
    };
    if (text.trim().replace(/^\uFEFF/, '')[0] === '{') {
      const ll = a => a.map(c => [Number(c[1]), Number(c[0])]);
      const geom = (g, p) => {
        if (!g) return;
        const c = g.coordinates, poly = r => { holes += r.length - 1; add('area', ll(r[0]), p); };
        if (g.type === 'Polygon') poly(c); else if (g.type === 'MultiPolygon') c.forEach(poly);
        else if (g.type === 'LineString') add('line', ll(c), p); else if (g.type === 'MultiLineString') c.forEach(l => add('line', ll(l), p));
        else if (g.type === 'Point') add('point', ll([c]), p); else if (g.type === 'MultiPoint') c.forEach(q => add('point', ll([q]), p));
        else if (g.type === 'GeometryCollection') g.geometries.forEach(x => geom(x, p));
      };
      const j = JSON.parse(text.trim().replace(/^\uFEFF/, ''));
      // παλιό πεδίο crs (το γράφει το QGIS): δεκτά μόνο WGS84/ETRS89 και ΕΓΣΑ87, τα άλλα θα έβγαιναν σε λάθος θέση
      const crs = j.crs?.properties?.name; if (crs && !/(CRS84h?|[:/](2100|4326|4258|4979))$/i.test(crs)) throw Error('crs');
      if (j.type === 'FeatureCollection') j.features.forEach(f => geom(f.geometry, f.properties || {}));
      else if (j.type === 'Feature') geom(j.geometry, j.properties || {}); else geom(j, {});
    } else {
      const d = new DOMParser().parseFromString(text, 'text/xml'), all = (e, t) => [...e.getElementsByTagNameNS('*', t)];
      if (d.getElementsByTagName('parsererror').length) throw Error('xml');
      const co = e => (all(e, 'coordinates')[0]?.textContent || '').trim().split(/\s+/).filter(Boolean).map(s => { const a = s.split(',').map(Number); return [a[1], a[0]]; });
      all(d, 'Placemark').forEach(m => {
        const kid = t => [...m.children].find(c => c.localName === t)?.textContent.trim();
        const p = { name: kid('name'), note: kid('description') }, raw = {};
        all(m, 'Data').forEach(e => { raw[e.getAttribute('name')] = all(e, 'value')[0]?.textContent.trim(); });
        all(m, 'SimpleData').forEach(e => { raw[e.getAttribute('name')] = e.textContent.trim(); });
        if (p.name) raw.name = p.name; if (p.note) raw.description = p.note;
        all(m, 'Data').forEach(e => { const k = e.getAttribute('name'); if (['kaek', 'afm', 'crop', 'variety', 'irrigation', 'orientation', 'visited', 'cartographic_code'].includes(k)) p[k] = all(e, 'value')[0]?.textContent.trim(); });
        const col = all(m, 'LineStyle')[0] && all(all(m, 'LineStyle')[0], 'color')[0]?.textContent.trim();
        if (/^[0-9a-f]{8}$/i.test(col)) p.color = '#' + col.slice(6) + col.slice(4, 6) + col.slice(2, 4);
        all(m, 'Polygon').forEach(e => { const o = all(e, 'outerBoundaryIs')[0]; holes += all(e, 'innerBoundaryIs').length; if (o) add('area', co(o), p, raw); });
        all(m, 'LineString').forEach(e => add('line', co(e), p, raw));
        all(m, 'Point').forEach(e => add('point', co(e), p, raw));
      });
    }
    return { items, raws, holes, skipped, egsa: egsaN };
  };
  // «37.98, 23.72» ή «37,98 23,72»
  const coords = s => {
    const m = s.trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[°]?\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*[°]?$/);
    if (!m) return null;
    const q = [m[1], m[2]].map(x => Number(x.replace(',', '.')));
    return ok(q) ? q : null;
  };
  return { dist, length, area, crosses, centre, toGeoJSON, toKML, parse, coords, esc, CROPS, IRR, egsa, fromEgsa, afmOk };
})();
