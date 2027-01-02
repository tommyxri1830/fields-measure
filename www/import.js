// Εισαγωγή αρχείων: αντιστοίχιση των πεδίων ξένων αρχείων με τα στοιχεία της εφαρμογής.
const Import = (() => {
  const key = s => plain(String(s)).replace(/[^a-zα-ω0-9]/g, '');
  const text = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v).trim();
  const DIR = [[/^βορ.*ανατολ/, 45], [/^βορ.*δυ[τσ]/, 315], [/^νοτ.*ανατολ/, 135], [/^νοτ.*δυ[τσ]/, 225], [/^βορ/, 0], [/^ανατολ/, 90], [/^νοτ/, 180], [/^δυ[τσ]/, 270]];
  const SHORT = { β: 0, βα: 45, α: 90, να: 135, ν: 180, νδ: 225, δ: 270, βδ: 315, n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315, north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
  let index = null; // κανονικό όνομα κάθε ποικιλίας και σε ποια καλλιέργεια ανήκει
  const variety = s => {
    if (!index) { index = Object.create(null); for (const c in VARIETIES) for (const v of VARIETIES[c]) for (const [n, own] of [[v.n, 1], ...`${v.syn}, ${v.lat}`.split(/[,;]/).filter(x => key(x)).map(x => [x, 0])]) { const e = index[key(n)] ||= { crops: new Set() }; e.crops.add(c); if (own) e.n = v.n; else e.alt = e.alt === undefined || e.alt === v.n ? v.n : ''; } }
    return index[key(s)];
  };
  // Κάθε στοιχείο: λέξεις που το προδίδουν και ανάγνωση τιμής. Επιστρέφει undefined όταν η τιμή δεν βγάζει νόημα.
  const T = {
    name: ['Όνομα', 'name ονομα ονομασια fieldname parcelname ονομαχωραφιου ονομααγροτεμαχιου τιτλοσ title label τοπωνυμιο τοποθεσια', s => s.slice(0, 80)],
    kaek: ['ΚΑΕΚ', 'kaek καεκ nationalcadastralreference', s => { const k = s.split('/')[0].replace(/\s/g, ''); return /^\d{10,11}$/.test(k) ? k.padStart(12, '0') : /^[\dA-ZΑ-Ω]{5,20}$/i.test(k) && /\d/.test(k) ? k : undefined; }],
    afm: ['ΑΦΜ καλλιεργητή', 'afm αφμ vat tin', s => { const a = s.replace(/^EL/i, '').replace(/[\s.-]/g, '').padStart(9, '0'); return Geo.afmOk(a) ? a : undefined; }],
    carto: ['Χαρτογραφικός κωδικός', 'cartographiccode χαρτογραφικοσ χαρτογραφικο χαρτογραφικου χαρτοκωδικοσ xartografikos xartografiko chartografikos ιλοτ ilot', s => /\d/.test(s) ? s.slice(0, 40) : undefined],
    crop: ['Καλλιέργεια', 'crop καλλιεργεια καλλιεργειεσ ειδοσκαλλιεργειασ kalliergeia croptype', s => { const k = plain(s); return /(^|[^a-zα-ω])(ελια|ελιεσ|ελιων|ελαιω|ελαιοδ|ελαιοποι|olive|olea|elia|elies)/.test(k) ? 'olive' : /(^|[^a-zα-ω])(αμπελ(?!οφασ)|οιναμπελ|σταφυλ|σταφιδ|vine|grape|vitis|ampel)/.test(k) ? 'vine' : undefined; }, v => Geo.CROPS[v]],
    variety: ['Ποικιλία', 'variety ποικιλια ποικιλιεσ cultivar poikilia', s => { const l = (variety(s) ? [s] : s.split(s.includes(';') ? ';' : /[,|+]|\s\/\s/)).map(x => x.trim().slice(0, 80)).filter(Boolean).map(x => { const e = variety(x); return e?.n || e?.alt || x; /* συνώνυμο δύο ποικιλιών: μένει όπως γράφτηκε */ }); return l.length ? [...new Set(l)] : undefined; }, v => v.join(', ')],
    irrigation: ['Άρδευση', 'irrigation αρδευση irrigated αρδευομενο ποτιστικο ardefsi', s => { const k = key(s); return /^(μη|οχι|ξηρ|no$|non|not|false|rainfed|dry|0$)/.test(k) ? 'no' : /^(αρδευ|ποτιστ|ναι|yes|y$|true|irrigat|σταγδην|drip|sprinkler|1$)/.test(k) ? 'yes' : undefined; }, v => Geo.IRR[v]],
    orientation: ['Προσανατολισμός', 'orientation προσανατολισμοσ aspect εκθεση', s => { const n = Number(s.replace(',', '.').replace(/°$/, '')); if (Number.isFinite(n)) return n >= 0 && n <= 360 ? Math.round(n) % 360 : undefined; const k = key(s); return (Object.hasOwn(SHORT, k) ? SHORT[k] : null) ?? DIR.find(d => d[0].test(k))?.[1]; }, v => dirText(v)],
    note: ['Σημειώσεις', 'note notes σημειωσεισ σημειωση παρατηρησεισ description περιγραφη comments comment remarks σχολια', s => s]
  };
  const OWN = new Set([...Object.keys(T), 'description', 'color', 'at', 'visited', 'cartographic_code']);
  const SYSTEM = /^(visited|objectid|fid|ogcfid|gid|globalid|shape(area|leng(th)?)?|color|at|style(url|hash)?|stroke(width|opacity)?|fill(opacity)?|tessellate|extrude|visibility|altitudemode|draworder|icon)$/;
  // Πρόταση: ίδιο όνομα, μετά όνομα που το περιέχει (ΑΦΜ_ΠΑΡΑΓΩΓΟΥ), μετά κομμένο όνομα shapefile (Καλλιεργει)
  const guess = (fields, raws) => {
    const map = {}, used = new Set(), fits = (id, f) => raws.some(p => { const s = text(p[f]); return s && T[id][2](s) !== undefined; });
    const order = ['kaek', 'afm', 'carto', 'crop', 'variety', 'irrigation', 'orientation', 'note', 'name'];
    const tests = [(k, a) => k === a, (k, a) => a.length > 2 && k.includes(a), (k, a) => k.length > 4 && a.startsWith(k)];
    for (const t of tests) for (const id of order) if (!map[id] && (id !== 'name' || t === tests[0])) { const f = T[id][1].split(' ').map(a => fields.find(f => !used.has(f) && t(key(f), a) && fits(id, f))).find(Boolean); if (f) { map[id] = f; used.add(f); } }
    return map;
  };
  const newId = i => Date.now().toString(36) + i + Math.random().toString(36).slice(2, 6);
  const build = (r, map, rest) => {
    const out = [], skip = new Set(Object.values(map));
    r.items.forEach((o, i) => {
      const p = r.raws[i], v = {}, notes = [];
      for (const id in T) { const s = text(p[map[id]]); if (!map[id] || !s) continue; v[id] = T[id][2](s); if (v[id] === undefined) notes.push(`${map[id]}: ${s}`); }
      if (v.variety && !v.crop) { // η ποικιλία φανερώνει την καλλιέργεια, αν υπάρχει μόνο στη μία λίστα
        const c = new Set(v.variety.flatMap(x => [...(variety(x)?.crops || [])])); if (c.size === 1) [v.crop] = c; else notes.push(`${T.variety[0]}: ${v.variety.join(', ')}`);
      }
      if (rest) for (const f in p) { const s = text(p[f]); if (s && !skip.has(f) && !SYSTEM.test(key(f))) notes.push(`${f}: ${s}`); }
      out.push({ type: o.type, pts: o.pts, at: o.at, color: o.color || COLORS[0], id: newId(i),
        name: v.name || (v.kaek ? Kaek.name(v.kaek, null, [...items, ...out]) : `Εισαγωγή ${i + 1}`), note: [v.note, ...notes].filter(Boolean).join('\n').slice(0, 4000),
        ...(o.seen ? { seen: o.seen } : {}), ...(v.kaek ? { kaek: v.kaek } : {}), ...(v.afm ? { afm: v.afm } : {}), ...(v.carto ? { carto: v.carto } : {}), ...(v.crop ? { crop: v.crop, vars: v.variety || [] } : {}), ...(v.irrigation ? { irr: v.irrigation } : {}), ...(v.orientation != null ? { dir: v.orientation } : {}) });
    });
    return out;
  };
  const save = (r, add) => {
    const before = items; items = [...items, ...add]; if (!saveItems()) { items = before; return; }
    closeSheet(); Filter.clear(); fit(add.flatMap(o => o.pts));
    toast(`Προστέθηκαν ${add.length}.` + (r.egsa ? ' Οι συντεταγμένες μετατράπηκαν από ΕΓΣΑ87, έλεγξε τη θέση στον χάρτη.' : '') + (r.skipped ? ` Δεν μπήκαν ${r.skipped} με συντεταγμένες που δεν διαβάζονται.` : '') + (r.holes ? ' Προσοχή: τα εσωτερικά κενά των πολυγώνων αγνοήθηκαν, το εμβαδόν τους βγαίνει μεγαλύτερο.' : ''));
  };
  function open(r) {
    const fields = [...new Set(r.raws.flatMap(Object.keys))].filter(f => r.raws.some(p => text(p[f]))), map = guess(fields, r.raws);
    // δικό μας αρχείο, ή χωρίς άλλα πεδία: μπαίνει αμέσως, όπως διαβάστηκε
    const own = fields.every(f => OWN.has(f)) && r.raws.every((p, i) => { const o = r.items[i], has = f => text(p[f]); return (!has('crop') || o.crop) && (!has('variety') || o.vars?.length) && (!has('irrigation') || o.irr) && (!has('afm') || o.afm) && (!has('orientation') || o.dir != null) && !(has('note') && has('description')); });
    if (own) return save(r, r.items.map((o, i) => ({ ...o, id: newId(i), name: o.name || `Εισαγωγή ${i + 1}`, color: o.color || COLORS[0] })));
    let rest = true; const n = r.items.length, show = s => esc(s.length > 40 ? s.slice(0, 40) + '…' : s);
    sheet('Αντιστοίχιση πεδίων', `<p>${n === 1 ? '1 σχήμα' : n + ' σχήματα'} στο αρχείο. Διάλεξε ποιο πεδίο του ταιριάζει σε κάθε στοιχείο.</p>
      ${Object.keys(T).map(id => `<label for="m_${id}">${T[id][0]}</label><select class="f" id="m_${id}" data-t="${id}"><option value="">Κανένα</option>${fields.map((f, i) => `<option value="${i}" ${map[id] === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select><p class="hint" id="h_${id}"></p>`).join('')}
      <label>Υπόλοιπα πεδία</label><div class="chips"><button id="mRest"></button></div><p class="hint" id="mLeft"></p>
      <div class="acts"><button class="main wide" id="mGo">Εισαγωγή ${n}</button></div>`);
    const draw = () => {
      for (const id in T) {
        const f = map[id], vals = f ? r.raws.map(p => text(p[f])).filter(Boolean) : [], read = vals.map(s => [s, T[id][2](s)]), ok = read.find(x => x[1] !== undefined), bad = read.filter(x => x[1] === undefined), fmt = T[id][3] || String;
        const shown = ok && fmt(ok[1]);
        $('h_' + id).textContent = !f ? (id === 'name' ? (map.kaek ? 'Θα μπει ΚΑΕΚ/0, ΚΑΕΚ/1…' : 'Θα μπει «Εισαγωγή 1», «Εισαγωγή 2»…') : '') : [ok && `π.χ. ${ok[0].slice(0, 40)}${shown !== ok[0] && id !== 'note' && id !== 'name' ? ' → ' + shown : ''}`, bad.length && `Δεν αναγνωρίζονται ${bad.length} από ${vals.length} (π.χ. ${bad[0][0].slice(0, 30)}). Θα γραφτούν στις σημειώσεις.`].filter(Boolean).join('. ');
        $('h_' + id).classList.toggle('bad', bad.length > 0);
      }
      const left = fields.filter(f => !Object.values(map).includes(f) && !SYSTEM.test(key(f)));
      $('mRest').textContent = 'Να μπουν στις σημειώσεις'; $('mRest').setAttribute('aria-pressed', rest); $('mRest').disabled = !left.length;
      $('mLeft').innerHTML = left.length ? left.map(show).join(', ') : 'Δεν περισσεύει κανένα.';
    };
    $('sheet').querySelectorAll('select').forEach(s => { s.onchange = () => {
      const f = fields[s.value]; if (s.value === '') delete map[s.dataset.t]; else {
        for (const id in map) if (map[id] === f) { delete map[id]; $('m_' + id).value = ''; } // κάθε πεδίο πάει σε ένα στοιχείο
        map[s.dataset.t] = f;
      }
      draw();
    }; });
    $('mRest').onclick = () => { rest = !rest; draw(); };
    $('mGo').onclick = () => save(r, build(r, map, rest));
    draw();
  }
  return { open, T };
})();
