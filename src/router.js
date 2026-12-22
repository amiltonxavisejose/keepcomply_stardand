import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './Home.vue'
import Dashboard from './pages/Dashboard.vue'
import Clients from './pages/Clients.vue'
import ClientDetail from './pages/ClientDetail.vue'
import Checks from './pages/Checks.vue'
import CheckDetail from './pages/CheckDetail.vue'
import Report from './pages/Report.vue'
import Lists from './pages/Lists.vue'
import Diligences from './pages/Diligences.vue'
import Settings from './pages/Settings.vue'
import Users from './pages/Users.vue'
import Billing from './pages/Billing.vue'
import Audit from './pages/Audit.vue'
import Operator from './pages/Operator.vue'
import { useApp } from './stores/app.js'

const routes = [
  { path: '/', component: Home, meta: { public: true, title: 'KeepComply Standard' } },
  { path: '/painel', component: Dashboard, meta: { title: 'Painel' } },
  { path: '/clientes', component: Clients, meta: { title: 'Clientes' } },
  { path: '/clientes/:id', component: ClientDetail, meta: { title: 'Ficha do cliente' } },
  { path: '/consultas', component: Checks, meta: { title: 'Consultas' } },
  { path: '/consultas/:id', component: CheckDetail, meta: { title: 'Comprovativo de consulta' } },
  { path: '/relatorios/:id', component: Report, meta: { title: 'Relatório de risco' } },
  { path: '/listas', component: Lists, meta: { title: 'Listas', shared: true } },
  { path: '/diligencias', component: Diligences, meta: { title: 'Diligências' } },
  { path: '/configuracoes', component: Settings, meta: { title: 'Configurações', admin: true } },
  { path: '/utilizadores', component: Users, meta: { title: 'Utilizadores', admin: true } },
  { path: '/subscricao', component: Billing, meta: { title: 'Subscrição', admin: true } },
  { path: '/auditoria', component: Audit, meta: { title: 'Auditoria', shared: true } },
  { path: '/operador', component: Operator, meta: { title: 'Painel do operador', op: true } },
  { path: '/:x(.*)*', redirect: '/' }
]

const router = createRouter({ history: createWebHashHistory(), routes })

router.beforeEach(to => {
  const s = useApp()
  if (to.path === '/') return s.user ? '/painel' : s.operator ? '/operador' : true
  if (s.operator) return to.meta.op || to.meta.shared ? true : '/operador'
  if (!s.user) return '/'
  if (to.meta.op || (to.meta.admin && s.user.role !== 'Administrador')) return '/painel'
})

export default router
