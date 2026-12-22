(function () {
  'use strict';
  const KC = window.KC;
  const M = window.KC_MOCKS;
  const { uid, now, fail, me, ten, mine, own, log, write, admin, limit, room, save, score } = KC;
  const db = () => KC.db;
  const allLists = () => [...M.peps, ...M.sanctions];

  const S = {
    subscribe(f) {
      if (f.ok === undefined) fail('É necessário aceitar os termos.');
      if (db().users.some(u => u.email === f.email)) fail('E-mail já registado.');
      if (!db().plans[f.plan]) fail('Plano inválido.');
      const id = uid(), value = db().plans[f.plan].price;
      const config = M.defaultConfig();
      config.matrixVersion = db().matrix;
      db().tenants.push({ id, name: f.name, nif: f.nif, category: f.category, plan: f.plan, config });
      db().users.push({ id: uid(), t: id, name: f.admin, email: f.email, role: 'Administrador', active: false });
      const p = { id: uid(), t: id, plan: f.plan, value, ref: String(1e8 + Math.random() * 9e8 | 0), state: 'Pendente', expires: now() + 3 * KC.DAY };
      db().pays.push(p);
      log('Subscrição criada', f.name, 'Pendente', id);
      return p;
    },

    reference() {
      const t = ten(); admin();
      let p = mine('pays').find(p => p.state === 'Pendente');
      if (!p) {
        p = { id: uid(), t: t.id, plan: t.plan, value: db().plans[t.plan].price, ref: String(1e8 + Math.random() * 9e8 | 0), state: 'Pendente', expires: now() + 3 * KC.DAY };
        db().pays.push(p);
        log('Referência gerada', p.ref);
      }
      return p;
    },

    pay(id) {
      const p = db().pays.find(p => p.id === id);
      if (!p) fail('Referência inexistente.');
      const t = db().tenants.find(x => x.id === p.t);
      if (me() && p.t !== me().t) fail('Registo inexistente nesta organização.');
      if (p.state === 'Pago') fail('Confirmação repetida: ignorada.');
      if (now() > p.expires) {
        p.state = 'Expirado'; save();
        fail('Referência expirada. Gere uma nova.');
      }
      p.state = 'Pago'; p.date = now();
      t.start = t.start || now();
      t.due = Math.max(t.due || 0, now()) + 30 * KC.DAY;
      log('Pagamento confirmado', p.ref, 'Sucesso', t.id);
    },

    client(f, id) {
      write();
      if (mine('clients').some(c => c.nif === f.nif && c.id !== id)) fail('Já existe um cliente com este NIF.');
      if (id) {
        Object.assign(own('clients', id), f);
        log('Cliente editado', f.name);
      } else {
        db().clients.push({ ...f, id: uid(), t: me().t, active: true });
        log('Cliente registado', f.name);
      }
    },

    owner(c, f) {
      write(); own('clients', c);
      const pct = +f.pct;
      if (!(pct >= 0 && pct <= 100)) fail('Percentagem entre 0 e 100.');
      const used = mine('owners').filter(o => o.c === c && o.parent === f.parent && o.kind === 'Participação').reduce((s, o) => s + o.pct, 0);
      if (f.kind === 'Participação' && used + pct > 100) fail('As participações neste nível excedem 100%.');
      db().owners.push({ ...f, pct, id: uid(), t: me().t, c });
      log('Beneficiário efectivo registado', f.name);
    },

    doc(c, f) {
      write();
      const cl = own('clients', c);
      if (!M.catalog.docTypes.includes(f.type)) fail('Tipo de documento inválido.');
      if (!String(f.number || '').trim()) fail('Indique o número do documento.');
      if (f.expiry && new Date(f.expiry + 'T23:59:59').getTime() < now()) fail('A validade do documento já expirou. Anexe uma versão renovada.');
      db().documents.push({ id: uid(), t: me().t, c, type: f.type, number: f.number.trim(), expiry: f.expiry || '', verified: false });
      log('Documento anexado', `${cl.name}: ${f.type} (${f.number.trim()})`);
    },

    verifyDoc(id) {
      write();
      const d = own('documents', id);
      if (!d.verified && KC.kyc.docExpired(d)) fail('Documento expirado: anexe uma versão renovada.');
      d.verified = !d.verified;
      const cl = db().clients.find(c => c.id === d.c);
      log(d.verified ? 'Documento verificado' : 'Verificação de documento anulada', `${cl?.name || ''}: ${d.type} (${d.number})`);
    },

    search(f) {
      write();
      if (!String(f.name || '').trim()) fail('Indique o nome a pesquisar.');
      const c = f.client ? own('clients', f.client) : null;
      const hits = allLists().map(e => {
        const names = [e.name, ...(e.aliases || [])];
        const best = Math.max(...names.map(n => score(f.name, n)));
        return {
          listId: e.id, type: e.type, name: e.name, aliases: e.aliases || [],
          position: e.position || '', program: e.program || '',
          country: e.country || '', nationality: e.nationality || '', dob: e.dob || '',
          source: e.source || '', listed: e.listed || '',
          score: best, status: 'Em análise', why: ''
        };
      }).filter(h => h.score >= 75).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

      const k = {
        id: uid(), t: me().t, client: f.client || '', name: f.name.trim(),
        dob: f.dob || '', nation: f.nation || '', date: now(), who: me().name,
        listDate: db().listDate, hits
      };
      db().checks.push(k);
      log('Consulta a listas', k.name + (c ? ' / ' + c.name : ''));
      return k;
    },

    classify(id, i, f) {
      write();
      const k = own('checks', id);
      const h = k.hits[i] || fail('Correspondência inexistente.');
      if (!M.catalog.matchStatuses.includes(f.status)) fail('Classificação inválida.');
      if (!String(f.why || '').trim()) fail('Justificação obrigatória.');
      h.status = f.status;
      h.why = f.why.trim();
      log('Correspondência classificada', `${h.name}: ${f.status}`);
    },

    assess(c, f) {
      write();
      const cl = own('clients', c);
      const checks = mine('checks').filter(k => k.client === c);
      if (!checks.length) fail('Faça primeiro a consulta a listas deste cliente.');
      const mat = KC.config.matrixFor(cl, ten());
      const factors = mat.criteria.map(cr => {
        const opt = cr.options.find(o => o.label === f[cr.key]) || fail('Resposta inválida: ' + cr.label);
        return [cr.label, opt.label, (+opt.points || 0) * (cr.weight ?? 1)];
      });
      const points = factors.reduce((s, x) => s + x[2], 0);
      const flags = checks.flatMap(k => k.hits).filter(h => h.status !== 'Falso positivo')
        .map(h => `${h.type}: ${h.name} (${h.status})`);
      const th = mat.thresholds;
      const level = flags.length || points >= th.high ? 'Alto' : points >= th.medium ? 'Médio' : 'Baixo';
      return { client: c, name: cl.name, factors, points, flags, level, matrix: mat.matrixVersion };
    },

    decide(a, f) {
      write();
      if (!M.catalog.decisions.includes(f.decision)) fail('Decisão inválida.');
      if (a.level === 'Alto' && !(String(f.why || '').trim() && String(f.measures || '').trim())) {
        fail('Risco alto exige justificação e medidas de diligência reforçada.');
      }
      const rec = {
        ...a, decision: f.decision, why: String(f.why || '').trim(), measures: String(f.measures || '').trim(),
        id: uid(), t: me().t, date: now(), who: me().name, matrix: a.matrix ?? KC.config.cfg(ten()).matrixVersion
      };
      db().assess.push(rec);
      log('Avaliação e decisão registadas', `${a.name} — ${a.level}`);
      if (f.decision === 'Recusar relação') log('Relação recusada', `${a.name} — KYC encerrado`);
      return rec;
    },

    approve(cId) {
      write();
      const c = own('clients', cId);
      if (!c.active) fail('Cliente desactivado.');
      const info = KC.kyc.info(c);
      if (info.rejected) fail('A relação foi recusada na avaliação de risco.');
      if (!info.preOk) fail('Complete as etapas 1 a 5 do processo KYC antes de aprovar.');
      if (!info.latestAssess) fail('Sem avaliação de risco.');
      if (info.approved) fail('KYC já aprovado para a avaliação actual.');
      const months = KC.config.matrixFor(c, ten()).reviewMonths[info.latestAssess.level] || 12;
      c.kyc = {
        status: 'Aprovado', approvedAt: now(), approvedBy: me().name,
        assessId: info.latestAssess.id, checkId: info.latestCheck?.id || '',
        nextReview: now() + months * 30 * KC.DAY
      };
      log('KYC aprovado', `${c.name} — risco ${info.latestAssess.level}; reavaliação em ${months} meses`);
      return c.kyc;
    },

    user(f) {
      admin(); write();
      if (!['Analista', 'Administrador'].includes(f.role)) fail('Perfil inválido.');
      if (!String(f.name || '').trim()) fail('Indique o nome.');
      if (db().users.some(u => u.email === f.email)) fail('E-mail já registado.');
      room(ten());
      db().users.push({ ...f, id: uid(), t: me().t, active: true, pass: 'demo123' });
      log('Utilizador criado', f.email);
    },

    login(email, pass) {
      const u = db().users.find(u => u.email === email);
      if (u?.locked) fail('Conta bloqueada após 3 tentativas. Recupere a palavra-passe.');
      if (!u || !u.active || u.pass !== pass) {
        if (u) {
          u.tries = (u.tries || 0) + 1;
          u.locked = u.tries >= 3;
          log('Login falhado', email, 'Recusado', u.t);
          save();
        }
        fail('Credenciais inválidas ou conta por activar.');
      }
      u.tries = 0;
      return u;
    }
  };

  KC.services = S;
})();
