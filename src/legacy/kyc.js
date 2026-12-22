(function () {
  'use strict';
  const KC = window.KC;
  const { mine, now, DAY, norm } = KC;

  const fmtDate = v => v ? new Date(v).toLocaleDateString('pt-PT') : '—';
  const key = s => norm(String(s || '')).join(' ');
  const docsOf = c => mine('documents').filter(d => d.c === c.id);
  const checksOf = c => mine('checks').filter(k => k.client === c.id).slice().sort((a, b) => a.date - b.date);
  const assessOf = c => mine('assess').filter(a => a.client === c.id).slice().sort((a, b) => a.date - b.date);

  const docExpired = d => !!d.expiry && new Date(d.expiry + 'T23:59:59').getTime() < now();
  const docValid = d => !!d.verified && !docExpired(d);
  const docState = d => docExpired(d) ? 'Expirado' : d.verified ? 'Verificado' : 'Por verificar';

  /* Pessoas obrigatoriamente triadas: o cliente e, se colectiva, os beneficiários efectivos. */
  function persons(c) {
    const list = [{ name: c.name, role: 'Cliente' }];
    if (c.type === 'Colectiva') {
      mine('owners').filter(o => o.c === c.id).forEach(o => list.push({ name: o.name, role: o.kind }));
    }
    return list;
  }

  function screeningFor(c, person) {
    const k = key(person.name);
    return checksOf(c).filter(ch => key(ch.name) === k);
  }

  function steps(c) {
    const docs = docsOf(c);
    const owners = mine('owners').filter(o => o.c === c.id);
    const checks = checksOf(c);
    const latestCheck = checks[checks.length - 1];
    const assess = assessOf(c);
    const latestAssess = assess[assess.length - 1];

    const missing = ['name', 'nif', 'country', 'address'].filter(k => !String(c[k] || '').trim());
    if (c.type === 'Singular' && !String(c.dob || '').trim()) missing.push('data de nascimento');
    if (c.type === 'Colectiva') {
      if (!String(c.sector || '').trim()) missing.push('sector de actividade');
      if (!String(c.reps || '').trim()) missing.push('representantes');
    }

    const requiredDoc = c.type === 'Singular' ? ['Documento de identificação'] : ['Certidão comercial', 'Escritura / Estatutos'];
    const reqDocs = docs.filter(d => requiredDoc.includes(d.type));
    const hasValidReq = reqDocs.some(docValid);
    const expired = docs.filter(docExpired);
    const pendingVerify = docs.filter(d => !d.verified && !docExpired(d));

    const people = persons(c).map(p => {
      const cs = screeningFor(c, p);
      const last = cs[cs.length - 1];
      const pending = cs.flatMap(k => k.hits).filter(h => h.status === 'Em análise').length;
      const stale = !!last && last.listDate !== KC.db.listDate;
      return { ...p, last, count: cs.length, pending, stale, covered: !!last && pending === 0 };
    });
    const screened = people.filter(p => p.covered).length;

    const approved = !!(c.kyc && c.kyc.status === 'Aprovado' && latestAssess && c.kyc.assessId === latestAssess.id);
    const rejected = latestAssess?.decision === 'Recusar relação';

    const st = [
      { key: 'identificacao', label: 'Identificação', ok: !missing.length,
        detail: missing.length ? 'Em falta: ' + missing.join(', ') + '.' : 'Elementos mínimos de identificação preenchidos.' },
      { key: 'documentos', label: 'Documentos comprovativos', ok: hasValidReq,
        detail: hasValidReq
          ? `${docs.length} documento(s) anexado(s); documento obrigatório verificado.`
          : (!docs.length ? 'Nenhum documento anexado.' : 'Falta documento obrigatório válido e verificado.')
            + (expired.length ? ` ${expired.length} expirado(s).` : '')
            + (pendingVerify.length ? ` ${pendingVerify.length} por verificar.` : '') },
      { key: 'beneficiarios', label: 'Beneficiários efectivos', ok: c.type === 'Singular' || owners.length > 0,
        detail: c.type === 'Singular' ? 'Pessoa singular: o próprio cliente.' : owners.length ? `${owners.length} registo(s) de participação/controlo.` : 'Sem beneficiários efectivos registados.' },
      { key: 'triagem', label: 'Triagem de sanções e PEP', ok: people.every(p => p.covered),
        detail: `${screened} de ${people.length} pessoa(s) triada(s) e sem correspondências por classificar.` },
      { key: 'risco', label: 'Avaliação de risco', ok: !!latestAssess,
        detail: latestAssess ? `Risco ${latestAssess.level} · ${latestAssess.decision}.` : 'Sem avaliação de risco concluída.' },
      { key: 'decisao', label: 'Decisão KYC e monitorização', ok: approved && !rejected,
        detail: rejected ? 'Relação recusada na avaliação de risco.'
          : approved ? `KYC aprovado em ${fmtDate(c.kyc.approvedAt)} por ${c.kyc.approvedBy} · próxima reavaliação em ${fmtDate(c.kyc.nextReview)}.`
            : c.kyc?.status === 'Aprovado' ? 'Revisão necessária: novo ciclo de decisão KYC.'
              : latestAssess ? 'Aprove o KYC para agendar a reavaliação.' : 'Conclua a avaliação de risco.' }
    ];

    return {
      steps: st, people, docs, owners, latestCheck, latestAssess, latestAssessDate: latestAssess?.date || 0,
      approved, rejected, preOk: st.slice(0, 5).every(s => s.ok), expired, pendingVerify
    };
  }

  function info(c) {
    const s = steps(c);
    let status;
    if (s.rejected) status = 'Recusado';
    else if (s.approved && s.preOk) status = 'Aprovado';
    else if (c.kyc || s.latestAssess) status = s.preOk ? 'Pronto para decisão' : (c.kyc ? 'Em revisão' : 'Em análise');
    else if (s.docs.length || s.owners.length || s.latestCheck) status = 'Em análise';
    else status = 'Em onboarding';

    const alerts = [];
    s.expired.forEach(d => alerts.push({ type: 'erro', text: `Documento expirado: ${d.type} (${d.number})` }));
    s.pendingVerify.forEach(d => alerts.push({ type: 'aviso', text: `Documento por verificar: ${d.type} (${d.number})` }));
    s.people.forEach(p => {
      if (!p.last) alerts.push({ type: 'aviso', text: `Sem triagem de listas para ${p.name}` });
      else if (p.pending) alerts.push({ type: 'aviso', text: `${p.name}: ${p.pending} correspondência(s) em análise` });
      else if (p.stale) alerts.push({ type: 'aviso', text: `Triagem desactualizada para ${p.name} (listas de ${p.last.listDate})` });
    });
    if (s.latestCheck && !s.latestAssess) alerts.push({ type: 'aviso', text: 'Avaliação de risco pendente' });
    if (s.latestCheck && s.latestAssess && s.latestAssess.date < s.latestCheck.date) {
      alerts.push({ type: 'aviso', text: 'Existe consulta a listas posterior à última avaliação de risco' });
    }
    if (c.kyc?.status === 'Aprovado' && s.latestAssess && c.kyc.assessId !== s.latestAssess.id) {
      alerts.push({ type: 'aviso', text: 'Nova avaliação de risco exige nova decisão KYC' });
    }
    const approvedNow = s.approved && s.preOk;
    if (approvedNow && c.kyc.nextReview) {
      if (c.kyc.nextReview < now()) alerts.push({ type: 'erro', text: `Reavaliação em atraso desde ${fmtDate(c.kyc.nextReview)}` });
      else if (c.kyc.nextReview - now() <= 30 * DAY) {
        alerts.push({ type: 'aviso', text: `Reavaliação nos próximos ${Math.max(0, Math.ceil((c.kyc.nextReview - now()) / DAY))} dia(s)` });
      }
    }

    return {
      ...s, status, alerts,
      done: s.steps.filter(x => x.ok).length, total: s.steps.length,
      canApprove: s.preOk && !!s.latestAssess && !s.rejected && !s.approved,
      overdue: approvedNow && !!c.kyc.nextReview && c.kyc.nextReview < now()
    };
  }

  KC.kyc = { info, steps, persons, docState, docExpired, docValid, fmtDate };
})();
