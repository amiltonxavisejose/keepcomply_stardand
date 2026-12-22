window.KC_MOCKS = window.KC_MOCKS || {};

/* Planos e preços demonstrativos (AOA). Valores reais pendentes de validação (P11). */
KC_MOCKS.plans = {
  Starter: { users: 1, price: 15000, features: 'Consulta a listas + avaliação de risco (versão manual)' },
  Essencial: { users: 3, price: 35000, features: 'Tudo do Starter + histórico + exportação de relatórios' },
  Profissional: { users: 10, price: 90000, features: 'Tudo do Essencial + perfis de risco + suporte prioritário' }
};
