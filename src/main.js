import './main.css'
import './legacy/mocks/peps.js'
import './legacy/mocks/sanctions.js'
import './legacy/mocks/catalog.js'
import './legacy/mocks/plans.js'
import './legacy/mocks/risk-matrix.js'
import './legacy/mocks/seed.js'
import './legacy/store.js'
import './legacy/config.js'
import './legacy/kyc.js'
import './legacy/services.js'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ui from '@nuxt/ui/vue-plugin'
import App from './App.vue'
import router from './router.js'
import { useApp } from './stores/app.js'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

/* A sessão persistida é carregada antes da navegação inicial para os guardas verem o utilizador. */
useApp(pinia).init().then(() => {
  app.use(router).use(ui)
  app.mount('#app')
})
