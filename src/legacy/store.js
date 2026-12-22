(function () {
  'use strict';
  window.KC = window.KC || {};
  const KC = window.KC;
  const M = window.KC_MOCKS;

  const KEY = 'kc3', DAY = 864e5, TOL = 7, DB_NAME = 'keepcomply', V = 3;
  const STORES = ['meta', 'tenants', 'users', 'tenantData', 'globalData'];
  const COLS = ['clients', 'owners', 'documents', 'checks', 'assess', 'pays'];
  let db = null, idb = null, useIdb = false, queue = Promise.resolve();

  const readLS = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return x && x.v === V ? x : null; } catch (e) { return null; } };
  const writeLS = () => {}; /* persistência só em IndexedDB */

  /* IndexedDB: uma partição (tenantData) por tenant; dados do operador em globalData. */
  function openIDB() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(Error('IndexedDB indisponível'));
      let settled = false;
      /* Alguns ambientes (ex.: headless/file://) não respondem ao pedido; não bloquear o arranque. */
      const timer = setTimeout(() => { if (!settled) { settled = true; rej(Error('IndexedDB sem resposta')); } }, 1600);
      const finish = (fn, v) => { if (settled) return; settled = true; clearTimeout(timer); fn(v); };
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => STORES.forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s, { keyPath: 'id' }));
      r.onsuccess = () => { if (settled) r.result.close(); else finish(res, r.result); };
      r.onerror = () => finish(rej, r.error || Error('Falha ao abrir IndexedDB'));
      r.onblocked = () => finish(rej, Error('IndexedDB bloqueado'));
    });
  }
  const readStore = (name, d) => new Promise((res, rej) => {
    const r = d.transaction(name, 'readonly').objectStore(name).getAll();
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

  function partition(src) {
    const buckets = {};
    const bucket = id => buckets[id] || (buckets[id] = { clients: [], owners: [], documents: [], checks: [], assess: [], pays: [], audit: [] });
    COLS.forEach(k => src[k].forEach(x => bucket(x.t)[k].push(x)));
    const audit = [];
    src.audit.forEach(a => a.t ? bucket(a.t).audit.push(a) : audit.push(a));
    return { buckets, audit };
  }

  function writeIDB() {
    const d = idb;
    if (!d) return Promise.resolve();
    const snap = JSON.parse(JSON.stringify(db));
    const { buckets, audit } = partition(snap);
    const meta = { id: 'meta', v: snap.v, s: snap.s, offset: snap.offset, plans: snap.plans, listDate: snap.listDate, matrix: snap.matrix, savedAt: snap.savedAt };
    return new Promise((res, rej) => {
      const tx = d.transaction(STORES, 'readwrite');
      const st = {};
      STORES.forEach(n => { st[n] = tx.objectStore(n); st[n].clear(); });
      st.meta.put(meta);
      snap.tenants.forEach(t => st.tenants.put(t));
      snap.users.forEach(u => st.users.put(u));
      Object.entries(buckets).forEach(([id, b]) => st.tenantData.put({ id, ...b }));
      st.globalData.put({ id: 'global', audit });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || Error('Transacção abortada'));
    });
  }

  async function load() {
    const ls = readLS();
    try {
      idb = await openIDB();
      useIdb = true;
      const [meta, tenants, users, td, gd] = await Promise.all(STORES.map(s => readStore(s, idb)));
      const m = meta[0];
      if (!m || m.v !== V) {
        db = ls || M.seed();
        save();
        return db;
      }
      if (ls && (ls.savedAt || 0) > (m.savedAt || 0)) {
        db = ls;
        save();
        return db;
      }
      const out = { ...m };
      delete out.id;
      out.tenants = tenants;
      out.users = users;
      COLS.forEach(k => { out[k] = []; });
      td.forEach(b => COLS.forEach(k => (b[k] || []).forEach(x => out[k].push({ ...x, t: x.t || b.id }))));
      out.audit = (gd[0]?.audit || []).concat(...td.map(b => (b.audit || []).map(a => ({ ...a, t: a.t || b.id }))));
      out.audit.sort((a, b) => a.date - b.date);
      db = out;
      return db;
    } catch (e) {
      useIdb = false;
      idb = null;
      db = ls || M.seed();
      if (!ls) save();
      return db;
    }
  }

  const save = () => {
    if (!db) return;
    db.savedAt = Date.now();
    writeLS();
    if (useIdb) queue = queue.then(writeIDB).catch(() => {});
  };
  const reset = () => { db = M.seed(); save(); };

  const uid = () => Math.random().toString(36).slice(2, 9);
  const now = () => Date.now() + db.offset * DAY;
  const fail = m => { throw Error(m); };
  const me = () => db.users.find(u => u.id === db.s?.u);
  const ten = () => db.tenants.find(t => t.id === me()?.t);
  const mine = k => db[k].filter(x => x.t === me().t); /* isolamento: tenant vem sempre da sessão */
  const own = (k, id) => mine(k).find(x => x.id === id) || fail('Registo inexistente nesta organização.');

  const log = (op, obj, res = 'Sucesso', t = me()?.t) => db.audit.push({
    date: now(), who: me()?.name || (db.s?.op ? 'Operador KeepComply' : 'Sistema'), t, op, obj, res
  });

  const state = t => {
    if (!t.due) {
      const p = db.pays.find(p => p.t === t.id);
      return !p || now() > p.expires ? 'Expirado' : 'Pendente';
    }
    const d = (t.due - now()) / DAY;
    return d > 0 ? 'Pago' : d > -TOL ? 'Em tolerância' : 'Suspenso';
  };
  const write = () => {
    if (state(ten()) === 'Suspenso') {
      log('Tentativa de escrita', 'Conta suspensa', 'Recusado');
      save();
      fail('Conta suspensa: apenas leitura e exportação. Regularize o pagamento.');
    }
  };
  const admin = () => me().role === 'Administrador' || fail('Apenas o administrador.');
  const limit = t => db.plans[t.plan].users;
  const room = t => db.users.filter(u => u.t === t.id && u.active).length < limit(t)
    || fail(`O plano ${t.plan} permite ${limit(t)} utilizador(es).`);

  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  function lev(a, b) {
    let r = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      let p = r[0];
      r[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const o = r[j];
        r[j] = Math.min(o + 1, r[j - 1] + 1, p + (a[i - 1] !== b[j - 1]));
        p = o;
      }
    }
    return r[b.length];
  }
  function score(a, b) {
    const x = norm(a), y = norm(b);
    if (!x.length) return 0;
    return Math.round(100 * x.reduce((s, w) => s + Math.max(...y.map(v => 1 - lev(w, v) / Math.max(w.length, v.length))), 0) / x.length);
  }

  Object.defineProperty(KC, 'db', { get: () => db, set: v => { db = v; } });
  Object.assign(KC, {
    KEY, DAY, TOL, load, save, reset, uid, now, fail, me, ten, mine, own, log, state, write, admin, limit, room, norm, score,
    storage: () => useIdb ? 'IndexedDB · partições por tenant' : 'localStorage (fallback)'
  });
})();
