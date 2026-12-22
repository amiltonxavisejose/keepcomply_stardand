window.KC_MOCKS = window.KC_MOCKS || {};

/* Matriz de risco demonstrativa — pesos e limiares a validar pela equipa de compliance (P9). */
KC_MOCKS.riskMatrix = {
  version: 1,
  thresholds: { medium: 3, high: 6 },
  reviewMonths: { Baixo: 24, Médio: 12, Alto: 6 }
};

KC_MOCKS.riskCriteria = [
  { key: 'natureza', label: 'Natureza do cliente', options: [
    { label: 'Pessoa singular residente', points: 0 },
    { label: 'Sociedade comercial', points: 1 },
    { label: 'Estrutura complexa / trust', points: 2 }
  ] },
  { key: 'origem', label: 'Origem dos fundos', options: [
    { label: 'Salário documentado', points: 0 },
    { label: 'Actividade comercial', points: 1 },
    { label: 'Não comprovada', points: 2 }
  ] },
  { key: 'geografia', label: 'Geografia', options: [
    { label: 'Angola', points: 0 },
    { label: 'Outro país', points: 1 },
    { label: 'Jurisdição de risco elevado', points: 2 }
  ] },
  { key: 'relacao', label: 'Relação de negócio', options: [
    { label: 'Pontual de baixo valor', points: 0 },
    { label: 'Continuada', points: 1 },
    { label: 'Elevado valor / invulgar', points: 2 }
  ] },
  { key: 'canal', label: 'Canal de distribuição', options: [
    { label: 'Presencial', points: 0 },
    { label: 'Por representante', points: 1 },
    { label: 'À distância sem verificação', points: 2 }
  ] }
];

/* Campos do cliente exigidos por lei — bloqueados na configuração do tenant. */
KC_MOCKS.legalFields = [
  { key: 'type', label: 'Tipo de cliente (pessoa singular / colectiva)' },
  { key: 'name', label: 'Nome / denominação social' },
  { key: 'nif', label: 'NIF' },
  { key: 'country', label: 'Nacionalidade / país de constituição' },
  { key: 'address', label: 'Morada' },
  { key: 'dob', label: 'Data de nascimento (pessoa singular)' },
  { key: 'sector', label: 'Sector de actividade (pessoa colectiva)' },
  { key: 'reps', label: 'Representantes (pessoa colectiva)' }
];

/* Diligências por nível e respectivas medidas (ranges calculados a partir da matriz). */
KC_MOCKS.diligences = [
  { level: 'Baixo', measures: 'Diligência padrão: identificação e verificação básicas, sem medidas adicionais.' },
  { level: 'Médio', measures: 'Diligência reforçada moderada: comprovar a origem dos fundos e confirmar os beneficiários efectivos.' },
  { level: 'Alto', measures: 'Diligência reforçada: decisão humana registada, documentação adicional, aprovação da direcção e monitorização contínua.' },
  { level: 'Agravado', measures: 'Diligência reforçada obrigatória (PEP ou sanção): decisão humana, averiguações adicionais e ponderação de comunicação à UIF (submissão externa ao protótipo).' }
];

KC_MOCKS.defaultConfig = function () {
  const M = KC_MOCKS;
  return {
    matrixVersion: M.riskMatrix.version,
    thresholds: { ...M.riskMatrix.thresholds },
    reviewMonths: { ...M.riskMatrix.reviewMonths },
    criteria: M.riskCriteria.map(c => ({
      key: c.key, label: c.label, legal: true, weight: 1, clients: [],
      options: c.options.map(o => ({ ...o }))
    })),
    diligences: M.diligences.map(d => ({ ...d })),
    customFields: [],
    clientOverrides: {}
  };
};
