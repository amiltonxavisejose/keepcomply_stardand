(function () {
  'use strict';
  const KC = window.KC;
  const M = window.KC_MOCKS;

  const cfg = tenant => {
    if (!tenant.config) tenant.config = M.defaultConfig();
    return tenant.config;
  };

  /* Campos personalizados aplicáveis: sem clientes = todos; com clientes = apenas esses. */
  function fieldsFor(client, tenant) {
    if (!tenant) return [];
    const list = cfg(tenant).customFields || [];
    if (!client || !client.id) return list.filter(f => !f.clients || !f.clients.length);
    return list.filter(f => !f.clients || !f.clients.length || f.clients.includes(client.id));
  }

  /* Matriz efectiva do cliente: critérios com âmbito + pesos/limiares do override do cliente. */
  function matrixFor(client, tenant) {
    const c = cfg(tenant);
    const cid = client?.id || '';
    const ov = (c.clientOverrides || {})[cid] || null;
    const criteria = c.criteria
      .filter(cr => !cr.clients || !cr.clients.length || cr.clients.includes(cid))
      .map(cr => ({ ...cr, weight: (ov?.weights && ov.weights[cr.key]) ?? cr.weight ?? 1 }));
    return {
      criteria,
      allCriteria: c.criteria,
      thresholds: { ...c.thresholds, ...(ov?.thresholds || {}) },
      reviewMonths: { ...c.reviewMonths, ...(ov?.reviewMonths || {}) },
      matrixVersion: c.matrixVersion,
      hasOverride: !!ov
    };
  }

  function maxPoints(client, tenant) {
    return matrixFor(client, tenant).criteria
      .reduce((s, cr) => s + (cr.weight || 1) * Math.max(0, ...cr.options.map(o => +o.points || 0)), 0);
  }

  function diligencesFor(tenant, client) {
    const mat = matrixFor(client || null, tenant);
    const { medium, high } = mat.thresholds;
    const max = maxPoints(client || null, tenant);
    const measures = lvl => (cfg(tenant).diligences || []).find(d => d.level === lvl)?.measures || '';
    return [
      { level: 'Baixo', range: `0 a ${Math.max(0, medium - 1)} pontos`, measures: measures('Baixo') },
      { level: 'Médio', range: `${medium} a ${Math.max(medium, high - 1)} pontos`, measures: measures('Médio') },
      { level: 'Alto', range: max >= high ? `${high} a ${max} pontos` : `${high}+ pontos`, measures: measures('Alto') },
      { level: 'Agravado', range: 'Qualquer pontuação (PEP ou sanção)', measures: measures('Agravado') }
    ];
  }

  function diligenceFor(tenant, client, level, flagged) {
    const list = diligencesFor(tenant, client);
    return list.find(d => d.level === (flagged ? 'Agravado' : level)) || list.find(d => d.level === level);
  }

  KC.config = { cfg, fieldsFor, matrixFor, maxPoints, diligencesFor, diligenceFor };
})();
