// Πλήρες αντίγραφο: ένα ZIP με όλα τα χωράφια και τις φωτογραφίες. Ανοίγει και σε υπολογιστή.
// dma.json: τα δεδομένα για την επαναφορά, xorafia.geojson: για άλλα προγράμματα, Φωτογραφίες/χωράφι/*.jpg
const Backup = (() => {
  const TAB = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n; });
  const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
  const count = (n, one, many) => n === 1 ? `1 ${one}` : `${n} ${many}`, fieldsN = n => count(n, 'χωράφι', 'χωράφια'), photosN = n => count(n, 'φωτογραφία', 'φωτογραφίες');
  const size = b => b < 1e6 ? `${Math.ceil(b / 1e3)} KB` : `${num(b / 1e6, 1)} MB`;

  // ZIP χωρίς συμπίεση: τα JPEG είναι ήδη συμπιεσμένα
  const zip = raw => { // raw: κρατά τα bytes, για μικρά ZIP που μπαίνουν σε άλλο ZIP
    const parts = [], dir = []; let at = 0;
    const head = (sig, n, f) => { const v = new DataView(new ArrayBuffer(n)); v.setUint32(0, sig, true); f(v); return v.buffer; };
    return {
      add(name, bytes, time) {
        const d = new Date(time), n = new TextEncoder().encode(name), crc = crc32(bytes), start = at;
        const day = Math.max(0, d.getFullYear() - 1980) << 9 | d.getMonth() + 1 << 5 | d.getDate(), clock = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1;
        const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, n.length > name.length ? 0x800 : 0, true); v.setUint16(o + 6, clock, true); v.setUint16(o + 8, day, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, bytes.length, true); v.setUint32(o + 18, bytes.length, true); v.setUint16(o + 22, n.length, true); };
        parts.push(head(0x04034b50, 30, v => common(v, 4)), n, raw ? bytes : new Blob([bytes]));
        dir.push(head(0x02014b50, 46, v => { v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, start, true); }), n);
        at += 30 + n.length + bytes.length; if (at > 3.9e9 || dir.length > 1.2e5) throw Error('big');
      },
      list() {
        const len = dir.reduce((s, x) => s + x.byteLength, 0), n = dir.length / 2;
        return [...parts, ...dir, head(0x06054b50, 22, v => { v.setUint16(8, n, true); v.setUint16(10, n, true); v.setUint32(12, len, true); v.setUint32(16, at, true); })];
      },
      end() { return new Blob(this.list(), { type: 'application/zip' }); },
      bytes() { const l = this.list().map(x => new Uint8Array(x)), b = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { b.set(x, i); i += x.length; } return b; }
    };
  };
  // Διαβάζει ένα ένα τα αρχεία του ZIP, χωρίς να το φορτώνει ολόκληρο στη μνήμη
  const unzip = async file => {
    const bytes = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()), view = b => new DataView(b.buffer);
    const from = Math.max(0, file.size - 65557), tail = view(await bytes(from, file.size)); let e = tail.byteLength - 22;
    while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('cut');
    const off = tail.getUint32(e + 16, true), d = await bytes(off, off + tail.getUint32(e + 12, true)), v = view(d), map = new Map();
    for (let p = 0, i = tail.getUint16(e + 10, true); i--;) {
      if (v.getUint32(p, true) !== 0x02014b50) throw Error('cut');
      const n = v.getUint16(p + 28, true);
      map.set(new TextDecoder().decode(d.subarray(p + 46, p + 46 + n)).normalize('NFC'), { method: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true), len: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return { names: [...map.keys()], read: async name => {
      const f = map.get(name.normalize('NFC')); if (!f) throw Error('missing');
      const h = view(await bytes(f.at, f.at + 30)), a = f.at + 30 + h.getUint16(26, true) + h.getUint16(28, true); let b = await bytes(a, a + f.len);
      if (f.method === 8) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); // αν το ξαναπακετάρισε υπολογιστής
      if (crc32(b) !== f.crc) throw Error('crc');
      return b;
    } };
  };

  async function make() {
    sheet('Πλήρες αντίγραφο', '<p id="kWait" role="status">Μαζεύω τα χωράφια και τις φωτογραφίες…</p><div class="acts"><button id="kSave" class="main wide" hidden>Αποθήκευση αντιγράφου</button></div><p id="kTip" hidden>' + (ios ? 'Διάλεξε «Αποθήκευση στα Αρχεία».' : 'Κράτα ένα αντίγραφο και έξω από το κινητό, π.χ. στο Google Drive.') + ' Το αντίγραφο γράφει και τα ΑΦΜ χωρίς κωδικό, γι’ αυτό φύλαξέ το σε μέρος που βλέπεις μόνο εσύ.</p>');
    const wait = $('kWait'), here = () => wait.isConnected && !$('sheet').hidden;
    try {
      const now = Date.now(), list = [...items], names = new Map(list.map(o => [o.id, o.name])), te = new TextEncoder();
      const metas = (await Photos.op('readonly', s => s.getAll())).filter(p => names.has(p.item)), z = zip(), photos = []; let lost = 0;
      for (const [i, p] of metas.entries()) {
        if (!here()) return; // έκλεισε το φύλλο
        wait.textContent = `Φωτογραφία ${i + 1} από ${metas.length}…`;
        const buf = await Photos.op('readonly', (s, full) => full.get(p.id)); if (!buf) { lost++; continue; }
        const folder = fname(names.get(p.item)).replace(/^[. ]+|[. ]+$/g, '') || 'χωράφι', d = new Date(p.at), t = new Date(p.at - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');
        const file = `Φωτογραφίες/${folder}/${t}-${p.id}.jpg`.normalize('NFC');
        z.add(file, new Uint8Array(buf), p.at); photos.push({ ...p, file });
      }
      z.add('xorafia.geojson', te.encode(Geo.toGeoJSON(list)), now);
      z.add('dma.json', te.encode(JSON.stringify({ app: 'DMA', v: 1, at: now, items: list, photos })), now);
      const blob = z.end(); if (!here()) return;
      wait.textContent = `Έτοιμο: ${fieldsN(list.length)} και ${photosN(photos.length)}, ${size(blob.size)}.` + (lost ? ` Δεν διαβάστηκαν: ${photosN(lost)} και λείπουν από το αντίγραφο.` : '');
      $('kSave').hidden = $('kTip').hidden = false; $('kSave').onclick = () => exportFile(`dma-antigrafo-${today()}.zip`, 'application/zip', blob); // χωριστό πάτημα: το iPhone ανοίγει την κοινοποίηση μόνο αμέσως μετά από άγγιγμα
    } catch (e) { if (here()) wait.textContent = e.message === 'big' ? 'Οι φωτογραφίες είναι πάρα πολλές για ένα αρχείο.' : 'Το αντίγραφο δεν έγινε: δεν διαβάστηκαν όλες οι φωτογραφίες. Κλείσε τελείως την εφαρμογή, άνοιξέ την ξανά και δοκίμασε πάλι.'; }
  }

  /* ---------- επαναφορά ---------- */
  const pt = q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite) && Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180, str = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
  const idOk = s => typeof s === 'string' && /^[\w-]{1,64}$/.test(s);
  // Το αρχείο μπορεί να έχει πειραχτεί: κρατά μόνο όσα ξέρει η εφαρμογή και έχουν σωστή μορφή
  const item = o => {
    if (!o || !idOk(o.id) || !['area', 'line', 'point'].includes(o.type) || !Array.isArray(o.pts) || o.pts.length < { area: 3, line: 2, point: 1 }[o.type] || !o.pts.every(pt)) return null;
    return { id: o.id, type: o.type, name: str(o.name, 200) || 'Χωρίς όνομα', note: str(o.note, 20000), color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : COLORS[0], pts: o.pts, at: Number.isFinite(o.at) ? o.at : Date.now(),
      ...(Object.hasOwn(Geo.CROPS, String(o.crop)) ? { crop: o.crop, vars: (Array.isArray(o.vars) ? o.vars : []).filter(x => typeof x === 'string').map(x => x.slice(0, 80)) } : {}), ...(Object.hasOwn(Geo.IRR, String(o.irr)) ? { irr: o.irr } : {}),
      ...(Number.isFinite(o.seen) && o.seen > 0 ? { seen: o.seen } : {}), ...(Number.isFinite(o.dir) && o.dir >= 0 && o.dir < 360 ? { dir: o.dir } : {}), ...(Geo.afmOk(String(o.afm)) ? { afm: String(o.afm) } : {}), ...(o.kaek ? { kaek: String(o.kaek).slice(0, 30) } : {}), ...(o.carto ? { carto: String(o.carto).slice(0, 40) } : {}) };
  };
  const photo = p => p && idOk(p.id) && idOk(p.item) && Number.isFinite(p.at) && pt(p.q) && typeof p.file === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.thumb) ? p : null;
  const same = o => JSON.stringify([o.type, o.name, o.pts]);

  async function open(file) {
    const z = await unzip(file), key = z.names.find(n => /(^|\/)dma\.json$/.test(n) && !n.startsWith('__MACOSX')); if (!key) throw Error('kmz');
    const root = key.slice(0, -8), d = JSON.parse(new TextDecoder().decode(await z.read(key)));
    if (d?.app !== 'DMA' || !Array.isArray(d.items) || !Array.isArray(d.photos)) throw Error('kmz');
    if (d.v !== 1) throw Error('newer');
    const list = d.items.map(item).filter(Boolean), pics = d.photos.map(photo).filter(Boolean);
    let bad = d.photos.length - pics.length; const badItems = d.items.length - list.length;
    sheet('Επαναφορά αντιγράφου', `<p>Αντίγραφο ${Number.isFinite(d.at) ? 'από ' + new Date(d.at).toLocaleString('el-GR', { dateStyle: 'medium', timeStyle: 'short' }) : ''} με ${fieldsN(list.length)} και ${photosN(pics.length)}.</p>
      <p>Προστίθενται μόνο όσα λείπουν. Τα χωράφια που έχεις ήδη μένουν όπως είναι.</p><p id="kWait" role="status"></p><div class="acts"><button id="kGo" class="main wide">Επαναφορά</button></div>`);
    const wait = $('kWait');
    $('kGo').onclick = async () => {
      $('kGo').disabled = true;
      // ίδιο χωράφι: ίδιο id, ή ίδιο όνομα και ίδια σημεία (π.χ. είχε μπει από GeoJSON)
      const ids = new Set(items.map(o => o.id)), twins = new Map(items.map(o => [same(o), o.id])), to = new Map(), add = [];
      for (const o of list) { const t = ids.has(o.id) ? o.id : twins.get(same(o)); to.set(o.id, t || o.id); if (!t) { add.push(o); ids.add(o.id); } }
      const before = items; items = [...items, ...add]; if (!saveItems()) { items = before; $('kGo').disabled = false; return; }
      add.forEach(o => Photos.untrash(o.id)); drawSaved();
      let put = 0, full = false;
      try {
        const have = new Set(await Photos.op('readonly', s => s.getAllKeys()));
        for (const [i, p] of pics.entries()) {
          wait.textContent = `Φωτογραφία ${i + 1} από ${pics.length}…`;
          if (!to.has(p.item)) { bad++; continue; }
          if (have.has(p.id)) continue;
          let b; try { b = await z.read(root + p.file); if (b[0] !== 0xFF || b[1] !== 0xD8) throw Error('jpeg'); } catch { bad++; continue; }
          await Photos.op('readwrite', (s, f) => { s.put({ id: p.id, item: to.get(p.item), at: p.at, q: p.q, note: str(p.note, 200), thumb: p.thumb }); f.put(b.buffer, p.id); }); put++;
        }
        navigator.storage?.persist?.().catch(() => {});
      } catch { full = true; }
      const msg = `Προστέθηκαν: ${fieldsN(add.length)} και ${photosN(put)}.` + (add.length < list.length ? ` Υπήρχαν ήδη: ${fieldsN(list.length - add.length)}.` : '') + (badItems ? ` Δεν διαβάστηκαν: ${fieldsN(badItems)}.` : '') + (bad ? ` Δεν διαβάστηκαν: ${photosN(bad)}.` : '')
        + (full ? ' Σταμάτησε πριν μπουν όλες οι φωτογραφίες, ίσως γέμισε ο χώρος. Ελευθέρωσε χώρο και άνοιξε ξανά το ίδιο αρχείο: θα συνεχίσει από εκεί.' : '');
      if (add.length) Filter.clear(); // να φαίνονται όσα μόλις μπήκαν
      if (add.length) fit(add.flatMap(o => o.pts));
      if (wait.isConnected && !$('sheet').hidden) { wait.textContent = msg; $('kGo').textContent = 'Εντάξει'; $('kGo').disabled = false; $('kGo').onclick = closeSheet; } else toast(msg);
    };
  }
  return { make, open, zip };
})();
