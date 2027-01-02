// Φωτογραφίες χωραφιών: γράφει πάνω ημερομηνία, ώρα και συντεταγμένες και τις κρατά στο κινητό (IndexedDB).
const Photos = (() => {
  // Ανοίγει τη βάση σε κάθε πράξη: στο iPhone μια ανοιχτή σύνδεση χάνεται όταν η εφαρμογή πάει στο παρασκήνιο.
  const op = (mode, fn) => new Promise((res, rej) => {
    const r = indexedDB.open('stremma', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('item', 'item'); r.result.createObjectStore('full'); };
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const d = r.result, t = d.transaction(['photos', 'full'], mode), q = fn(t.objectStore('photos'), t.objectStore('full'));
      t.oncomplete = () => { d.close(); res(q?.result); };
      t.onabort = () => { d.close(); rej(t.error); };
    };
  });
  const when = (at, sec = true) => { const d = new Date(at), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}${sec ? ':' + p(d.getSeconds()) : ''}`; };
  // Η καλύτερη θέση μέσα σε 12 δευτερόλεπτα, ή αμέσως μόλις η ακρίβεια φτάσει τα 10 μ.
  const locate = () => new Promise(res => {
    if (!navigator.geolocation) return res(null);
    let best = null, w;
    const end = () => { clearTimeout(t); navigator.geolocation.clearWatch(w); res(best); }, t = setTimeout(end, 12000);
    w = navigator.geolocation.watchPosition(p => {
      if (!best || p.coords.accuracy < best.acc) best = { q: [p.coords.latitude, p.coords.longitude], acc: p.coords.accuracy };
      if (best.acc <= 10) end();
    }, e => { if (e.code === 1) end(); }, { enableHighAccuracy: true, maximumAge: 0 });
  });
  const lines = (name, at, q, note) => { const g = Geo.egsa(q); return [name, when(at), g && `ΕΓΣΑ87  Χ: ${g[0].toFixed(0)}  Υ: ${g[1].toFixed(0)}`, `WGS84  ${fPt(q)}`, note].filter(Boolean); };
  const draw = (img, max) => {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height); return c; // στη μνήμη και όχι στην κάρτα γραφικών, που αδειάζει όταν ανοίγει η κάμερα
  };
  // Κενός καμβάς (ή τελείως μαύρος) σημαίνει ότι το κινητό δεν ζωγράφισε τη φωτογραφία
  const blank = c => {
    const s = document.createElement('canvas'); s.width = s.height = 16; const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 6) return false;
    return true;
  };
  // Διαβάζει αμέσως το αρχείο της κάμερας και δοκιμάζει τρεις τρόπους, με έλεγχο ότι βγήκε εικόνα
  const picture = async f => {
    const blob = new Blob([await f.arrayBuffer()], { type: f.type || 'image/jpeg' });
    const viaImg = async src => { const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = src; }); await i.decode?.().catch(() => {}); return draw(i, 2048); };
    const ways = [
      async () => { const u = URL.createObjectURL(blob); try { return await viaImg(u); } finally { URL.revokeObjectURL(u); } },
      async () => { const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }); try { return draw(b, 2048); } finally { b.close(); } },
      () => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); }).then(viaImg)
    ];
    for (const w of ways) { try { const c = await w(); if (!blank(c)) return c; } catch {} await new Promise(r => setTimeout(r, 250)); }
    throw Error('blank');
  };
  const stamp = (c, l) => {
    const x = c.getContext('2d', { willReadFrequently: true }), font = (s, i) => `${i < 3 ? 600 : 400} ${s}px system-ui,sans-serif`;
    let s = Math.min(c.width, c.height) / 24; const pad = s * 0.7, room = c.width - 2 * pad;
    // το μέγεθος το ορίζουν οι γραμμές με τα στοιχεία, ένα μακρύ όνομα κόβεται
    const widest = Math.max(...l.slice(1).map((t, i) => { x.font = font(s, i + 1); return x.measureText(t).width; }));
    if (widest > room) s *= room / widest;
    x.font = font(s, 0); let n = l[0]; while (n.length > 1 && x.measureText(n).width > room) n = n.slice(0, n.endsWith('…') ? -2 : -1) + '…';
    const step = s * 1.35, H = l.length * step + pad * 1.2;
    x.fillStyle = 'rgba(0,0,0,.62)'; x.fillRect(0, c.height - H, c.width, H); x.fillStyle = '#fff'; x.textBaseline = 'top';
    [n, ...l.slice(1)].forEach((t, i) => { x.font = font(s, i); x.fillText(t, pad, c.height - H + pad * 0.7 + i * step); });
  };
  // Στοιχεία λήψης από το EXIF ενός JPEG: {at, q, acc}, ό,τι λείπει είναι null
  const exif = buf => {
    const out = { at: null, q: null, acc: null }, v = new DataView(buf);
    try {
      if (v.getUint16(0) !== 0xFFD8) return out;
      let p = 2; while (v.getUint16(p) !== 0xFFE1 || v.getUint32(p + 4) !== 0x45786966) { if (v.getUint8(p) !== 0xFF || v.getUint8(p + 1) === 0xDA) return out; p += 2 + v.getUint16(p + 2); }
      const t = p + 10, le = v.getUint16(t) === 0x4949, u16 = a => v.getUint16(a, le), u32 = a => v.getUint32(a, le);
      const ifd = off => { const m = {}; for (let i = 0, n = u16(t + off); i < n; i++) { const e = t + off + 2 + i * 12; m[u16(e)] = e; } return m; };
      const str = e => { const n = u32(e + 4), a = n > 4 ? t + u32(e + 8) : e + 8; let r = ''; for (let i = 0; i < n; i++) { const c = v.getUint8(a + i); if (c) r += String.fromCharCode(c); } return r; };
      const rat = (e, i = 0) => { const a = t + u32(e + 8) + i * 8; return u32(a) / u32(a + 4); };
      const main = ifd(u32(t + 4));
      if (main[0x8769]) {
        const x = ifd(u32(main[0x8769] + 8)), m = x[0x9003] && str(x[0x9003]).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
        if (m && +m[1] > 1990) out.at = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
      }
      if (main[0x8825]) {
        const g = ifd(u32(main[0x8825] + 8)), deg = e => rat(e) + rat(e, 1) / 60 + rat(e, 2) / 3600;
        if (g[1] && g[2] && g[3] && g[4]) {
          const q = [deg(g[2]) * (str(g[1]) === 'S' ? -1 : 1), deg(g[4]) * (str(g[3]) === 'W' ? -1 : 1)];
          if (q.every(Number.isFinite) && (q[0] || q[1])) { out.q = q; if (g[0x1F]) { const a = rat(g[0x1F]); if (a > 0 && a < 1e5) out.acc = a; } }
        }
      }
    } catch {}
    return out;
  };
  const pick = (input, fn) => { input.value = ''; input.onchange = () => { if (input.files[0]) fn(input.files[0]); }; input.click(); };
  // Γνωστό σφάλμα του iPhone: μετά το παρασκήνιο, η κάμερα ανοίγει μαύρη στις εφαρμογές της αρχικής οθόνης (WebKit 202884)
  document.getElementById('cam').addEventListener('cancel', () => { if (navigator.standalone) toast('Ήταν μαύρη η κάμερα; Βγάλε τη φωτογραφία με την Κάμερα του iPhone και μετά πάτα «Από τις Φωτογραφίες».'); });
  const take = o => { const t0 = Date.now(); pick($('cam'), f => {
    if (f.lastModified > 1e12 && f.lastModified < t0 - 6e5) return toast('Αυτή η φωτογραφία είναι παλιά. Για παλιές φωτογραφίες πάτα «Από τις Φωτογραφίες».');
    add(o, f, { at: Date.now(), q: null });
  }); };
  const fromLibrary = o => pick($('lib'), async f => {
    const x = exif(await f.arrayBuffer().catch(() => new ArrayBuffer(0)));
    if (!x.at) return toast('Αυτή η εικόνα δεν γράφει πότε τραβήχτηκε και δεν μπορεί να μπει. Διάλεξε φωτογραφία από την κάμερα του κινητού.');
    add(o, f, x);
  });
  async function add(o, f, { at, q, acc }) {
    const live = !q && Math.abs(Date.now() - at) < 3e5; // η τωρινή θέση ισχύει μόνο για φωτογραφία των τελευταίων λεπτών
    sheet('Φωτογραφία', `<p id="pWait" role="status">${live ? 'Βρίσκω τη θέση σου με GPS. Μείνε στο σημείο λίγα δευτερόλεπτα…' : 'Ετοιμάζω τη φωτογραφία…'}</p>`); const wait = $('pWait');
    const watching = () => wait.isConnected && !$('sheet').hidden;
    try {
      const [loc, c] = await Promise.all([live ? locate() : null, picture(f)]);
      const note = q ? 'Θέση από τη φωτογραφία' + (acc ? ` ±${Math.ceil(acc)} μ.` : '') : loc ? `Ακρίβεια GPS ±${Math.ceil(loc.acc)} μ.` : 'Χωρίς GPS: θέση από το κέντρο του χωραφιού';
      const at2 = q || loc?.q || Geo.centre(o.pts);
      stamp(c, lines(o.name, at, at2, note));
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); if (!blob) throw Error('jpeg');
      const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), item: o.id, at, q: at2, note, thumb: draw(c, 320).toDataURL('image/jpeg', 0.7) }, buf = await blob.arrayBuffer();
      await op('readwrite', (s, full) => { s.put(p); full.put(buf, p.id); });
      navigator.storage?.persist?.().catch(() => {});
      if (watching()) view(o, p); else toast('Η φωτογραφία αποθηκεύτηκε.');
    } catch (e) {
      const t = e?.name === 'QuotaExceededError' ? 'Η φωτογραφία δεν αποθηκεύτηκε: δεν υπάρχει χώρος στο κινητό.' : e?.message === 'blank' ? 'Η φωτογραφία ήρθε μαύρη και δεν αποθηκεύτηκε. Βγάλε την με την Κάμερα του κινητού και μετά πάτα «Από τις Φωτογραφίες».' : 'Η φωτογραφία δεν αποθηκεύτηκε. Δοκίμασε ξανά.';
      if (watching()) wait.textContent = t; else toast(t);
    }
  }
  const show = async (o, box) => {
    const l = (await op('readonly', s => s.index('item').getAll(o.id)).catch(() => [])).sort((a, b) => b.at - a.at);
    if (!box.isConnected) return;
    box.innerHTML = l.map((p, i) => `<button data-i="${i}" aria-label="Φωτογραφία ${when(p.at, false)}"><img src="${p.thumb}" alt=""><small>${when(p.at, false)}</small></button>`).join('');
    box.querySelectorAll('button').forEach(b => { b.onclick = () => view(o, l[b.dataset.i]); });
  };
  let url = null;
  async function view(o, p) {
    sheet(o.name, `<img id="pImg" alt="Φωτογραφία ${when(p.at)}"><div class="acts"><button id="pShare" class="main wide" disabled>Κοινοποίηση ή αποθήκευση</button><button id="pBack">Πίσω στο χωράφι</button><button id="pDel" class="red">Διαγραφή</button></div>`);
    const img = $('pImg'), share = $('pShare'), now = () => items.find(i => i.id === o.id) || o;
    $('pBack').onclick = () => detail(o.id);
    const buf = await op('readonly', (s, full) => full.get(p.id)).catch(() => null);
    if (!img.isConnected) return;
    if (!buf) { img.replaceWith('Η φωτογραφία δεν διαβάστηκε.'); return; }
    const blob = new Blob([buf], { type: 'image/jpeg' }); if (url) URL.revokeObjectURL(url); img.src = url = URL.createObjectURL(blob);
    share.disabled = false; share.onclick = () => shareFile(`${fname(now().name)}-${when(p.at).replace(/(\d+)\/(\d+)\/(\d+) /, '$3-$2-$1-').replace(/:/g, '')}.jpg`, 'image/jpeg', blob);
    $('pDel').onclick = async () => {
      try { await op('readwrite', (s, full) => { s.delete(p.id); full.delete(p.id); }); } catch { return; }
      closeSheet(); toast('Η φωτογραφία διαγράφηκε.', async () => { await op('readwrite', (s, full) => { s.put(p); full.put(buf, p.id); }); detail(o.id); });
    };
  }
  // Οι φωτογραφίες σβησμένου χωραφιού φεύγουν στο επόμενο άνοιγμα, ώστε να δουλεύει η «Αναίρεση»
  const trash = (...ids) => store('trash', [...load('trash', []), ...ids]), untrash = (...ids) => store('trash', load('trash', []).filter(x => !ids.includes(x)));
  const count = async ids => { const s = new Set(ids); return (await op('readonly', p => p.index('item').getAll())).filter(p => s.has(p.item)).length; };
  const purge = async () => {
    const l = load('trash', []).filter(id => !items.some(i => i.id === id)); if (!l.length) return;
    try {
      for (const id of l) { const k = await op('readonly', s => s.index('item').getAllKeys(id)); await op('readwrite', (s, full) => { k.forEach(x => { s.delete(x); full.delete(x); }); }); }
      store('trash', []);
    } catch {}
  };
  return { op, take, fromLibrary, show, trash, untrash, count, purge };
})();
