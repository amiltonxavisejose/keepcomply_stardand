<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from './stores/app.js'
import { loginFlow, subscribeFlow, paymentFlow } from './lib/flows.js'
import { kz } from './lib/format.js'
import { usePageTitle } from './lib/page.js'

const s = useApp()
const router = useRouter()
const KC = window.KC
usePageTitle('KeepComply Standard')

const plans = computed(() => Object.entries(s.db?.plans || {}))
const pendingTenants = computed(() => (s.db?.tenants || []).filter(t => !t.due))
const demoAccounts = computed(() => {
  const users = s.db?.users || []
  const tenants = s.db?.tenants || []
  const list = []
  tenants.filter(t => t.due).forEach(t => {
    const admin = users.find(u => u.t === t.id && u.role === 'Administrador' && u.active)
    if (admin) list.push({ user: admin, org: t.name, role: 'Administrador' })
  })
  users.filter(u => u.role === 'Analista' && u.active).forEach(u => {
    const t = tenants.find(x => x.id === u.t)
    if (t) list.push({ user: u, org: t.name, role: 'Analista' })
  })
  return list
})

const pendingActions = computed(() => pendingTenants.value.map(t => ({
  label: `Retomar pagamento: ${t.name}`,
  icon: 'i-lucide-credit-card',
  color: 'warning',
  variant: 'outline',
  size: 'sm',
  onClick: () => paymentFlow(s, t.id)
})))

function scrollTo(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function enterDemo(user) {
  s.run(() => {
    s.db.s = { u: user.id }
    KC.log('Início de sessão', user.email)
  })
  router.push('/painel')
}

function enterOperator() {
  s.run(() => { s.db.s = { op: true } })
  router.push('/operador')
}

function resetDemo() {
  s.confirm({
    title: 'Repor dados de demonstração',
    message: 'Todos os dados actuais (clientes, avaliações, pagamentos e auditoria) serão substituídos pelos dados iniciais de demonstração. Esta acção não pode ser anulada.',
    confirmLabel: 'Repor demonstração',
    color: 'error',
    onConfirm() {
      s.reset()
      router.push('/')
    }
  })
}

const features = [
  { icon: 'i-lucide-user-check', title: 'Processo KYC completo', text: 'Registo de clientes, beneficiários efectivos, documentos e etapas de decisão num só processo.' },
  { icon: 'i-lucide-library', title: 'Listas de sanções e PEP', text: 'Pesquisa aproximada com classificação humana de cada correspondência e comprovativo arquivado.' },
  { icon: 'i-lucide-shield-check', title: 'Risco e auditoria', text: 'Matriz de risco configurável, diligências por nível e registo de auditoria só de acréscimo.' }
]

const steps = [
  { n: 1, title: 'Escolha o plano', text: 'Seleccione o plano adequado ao número de utilizadores da sua organização.' },
  { n: 2, title: 'Receba a referência', text: 'É emitida uma referência Multicaixa fictícia válida por 3 dias.' },
  { n: 3, title: 'Simule o pagamento', text: 'Confirme a referência para activar a subscrição por 30 dias.' },
  { n: 4, title: 'Active a conta', text: 'Defina a palavra-passe e entre com o e-mail do administrador.' }
]
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white">
    <UHeader :toggle="false" :ui="{ root: 'bg-white/95', container: 'max-w-6xl px-4 sm:px-6' }">
      <template #left>
        <RouterLink to="/" class="flex items-center gap-2.5" aria-label="KeepComply Standard">
          <span class="flex size-8 items-center justify-center rounded-lg bg-primary text-white">
            <UIcon name="i-lucide-shield-check" class="size-5" />
          </span>
          <span class="leading-tight">
            <span class="block text-base font-semibold text-highlighted">KeepComply</span>
            <span class="block text-[10px] font-medium uppercase tracking-[0.18em] text-gray-400">Standard</span>
          </span>
        </RouterLink>
      </template>
      <template #right>
        <nav class="hidden items-center gap-1 md:flex" aria-label="Secções">
          <UButton color="neutral" variant="ghost" @click="scrollTo('planos')">Planos</UButton>
          <UButton color="neutral" variant="ghost" @click="scrollTo('como-funciona')">Como funciona</UButton>
          <UButton color="neutral" variant="ghost" @click="scrollTo('demo')">Demonstração</UButton>
        </nav>
        <UButton color="neutral" variant="outline" icon="i-lucide-log-in" @click="loginFlow(s, router)">Entrar</UButton>
      </template>
    </UHeader>

    <main class="flex-1">
      <!-- Hero -->
      <section class="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-12 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:pb-20 lg:pt-20">
        <div class="min-w-0">
          <UBadge color="neutral" variant="soft" icon="i-lucide-shield-check" label="Standard · KYC & AML" />
          <h1 class="mt-5 text-3xl font-semibold tracking-tight text-highlighted sm:text-4xl lg:text-5xl lg:leading-[1.1]">
            Conformidade KYC e AML para entidades não financeiras
          </h1>
          <p class="mt-4 max-w-xl text-base leading-relaxed text-gray-600 sm:text-lg">
            Prevenção do branqueamento de capitais para escritórios de advocacia, contabilidade e pequenas empresas:
            processo KYC, listas de sanções e PEP, avaliação de risco e auditoria.
          </p>
          <div class="mt-7 flex flex-wrap items-center gap-3">
            <UButton size="lg" icon="i-lucide-arrow-down" @click="scrollTo('planos')">Ver planos e preços</UButton>
            <UButton size="lg" color="neutral" variant="outline" icon="i-lucide-play" @click="scrollTo('demo')">Experimentar demonstração</UButton>
          </div>
          <p class="mt-4 text-xs text-muted">Preços e dados demonstrativos · pagamento simulado · sem cartão</p>
        </div>

        <div class="min-w-0">
          <div class="rounded-2xl border border-default bg-white p-5 shadow-sm sm:p-6">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <span class="flex size-9 items-center justify-center rounded-lg bg-gray-100">
                  <UIcon name="i-lucide-clipboard-check" class="size-5 text-gray-500" />
                </span>
                <div>
                  <p class="text-sm font-semibold text-highlighted">Processo KYC &amp; AML</p>
                  <p class="text-xs text-muted">Kwanza Trading, Lda</p>
                </div>
              </div>
              <UBadge color="neutral" variant="soft" label="Demonstração" />
            </div>
            <ul class="mt-5 space-y-3">
              <li v-for="item in ['Identificação', 'Documentos comprovativos', 'Beneficiários efectivos', 'Triagem de sanções e PEP', 'Avaliação de risco']" :key="item" class="flex items-center gap-2.5 text-sm text-gray-700">
                <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-gray-100">
                  <UIcon name="i-lucide-check" class="size-3 text-gray-600" />
                </span>
                {{ item }}
              </li>
              <li class="flex items-center gap-2.5 text-sm text-gray-500">
                <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                  <UIcon name="i-lucide-flag" class="size-3" />
                </span>
                Decisão KYC e monitorização
              </li>
            </ul>
            <div class="mt-5 flex items-center justify-between rounded-lg border border-default bg-gray-50 px-3 py-2.5">
              <span class="text-xs text-muted">Nível de risco avaliado</span>
              <UBadge color="warning" variant="subtle" label="Médio" />
            </div>
          </div>
        </div>
      </section>

      <!-- Destaques -->
      <section class="border-y border-default bg-gray-50/60">
        <div class="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3 sm:px-6">
          <div v-for="f in features" :key="f.title" class="flex gap-3">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-lg border border-default bg-white">
              <UIcon :name="f.icon" class="size-5 text-gray-500" />
            </span>
            <div class="min-w-0">
              <h2 class="text-sm font-semibold text-highlighted">{{ f.title }}</h2>
              <p class="mt-1 text-sm leading-relaxed text-gray-600">{{ f.text }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Planos -->
      <section id="planos" class="scroll-mt-20 py-14 sm:py-16">
        <div class="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div class="max-w-2xl">
            <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">Planos</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">Escolha o plano da sua organização</h2>
            <p class="mt-2 text-sm leading-relaxed text-gray-600 sm:text-base">
              Todos os planos incluem clientes, beneficiários efectivos, KYC, consultas, avaliação de risco, relatórios e histórico.
              A diferenciação de funcionalidades por plano está por validar.
            </p>
          </div>

          <div v-if="pendingTenants.length" class="mt-6">
            <UAlert
              color="warning"
              variant="subtle"
              icon="i-lucide-clock"
              title="Subscrições por concluir"
              description="Existem organizações com pagamento por confirmar. Retome o pagamento para activar o acesso."
              :actions="pendingActions"
            />
          </div>

          <div class="mt-8 grid gap-4 md:grid-cols-3 lg:gap-6">
            <UCard v-for="([name, plan], i) in plans" :key="name" :ui="{ root: 'flex flex-col border-default', body: 'flex flex-1 flex-col p-5 sm:p-6' }">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-lg font-semibold text-highlighted">{{ name }}</h3>
                <UBadge v-if="i === 1" color="neutral" variant="soft" label="Recomendado" />
              </div>
              <div class="mt-3 flex items-end gap-1">
                <span class="text-3xl font-semibold tracking-tight text-highlighted">{{ kz(plan.price) }}</span>
              </div>
              <p class="mt-1 text-sm text-muted">por mês (demo) · até {{ plan.users }} utilizador(es)</p>
              <p class="mt-4 min-h-10 text-sm leading-relaxed text-gray-600">{{ plan.features }}</p>
              <ul class="mt-4 space-y-2 border-t border-default pt-4">
                <li v-for="item in ['Clientes e beneficiários efectivos', 'KYC e avaliação de risco', 'Relatórios e histórico']" :key="item" class="flex items-center gap-2 text-sm text-gray-600">
                  <UIcon name="i-lucide-check" class="size-4 shrink-0 text-gray-400" />{{ item }}
                </li>
              </ul>
              <div class="mt-6 flex-1"></div>
              <UButton color="neutral" variant="outline" block trailing-icon="i-lucide-arrow-right" @click="subscribeFlow(s, name)">
                Subscrever {{ name }}
              </UButton>
            </UCard>
          </div>
          <p class="mt-4 text-xs text-muted">
            Todos os planos: clientes, beneficiários efectivos, KYC, consultas, avaliação de risco, relatórios e histórico.
            A diferenciação de funcionalidades por plano está por validar.
          </p>
        </div>
      </section>

      <!-- Como funciona -->
      <section id="como-funciona" class="scroll-mt-20 border-y border-default bg-gray-50/60 py-14 sm:py-16">
        <div class="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div class="max-w-2xl">
            <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">Como funciona</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">Da subscrição ao primeiro cliente</h2>
            <p class="mt-2 text-sm leading-relaxed text-gray-600 sm:text-base">
              Escolha o plano, receba a referência, simule o pagamento e active a conta. Preços e dados são demonstrativos.
            </p>
          </div>
          <ol class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <li v-for="st in steps" :key="st.n" class="rounded-xl border border-default bg-white p-5">
              <span class="flex size-8 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-600">{{ st.n }}</span>
              <h3 class="mt-3 text-sm font-semibold text-highlighted">{{ st.title }}</h3>
              <p class="mt-1 text-sm leading-relaxed text-gray-600">{{ st.text }}</p>
            </li>
          </ol>
        </div>
      </section>

      <!-- Demonstração -->
      <section id="demo" class="scroll-mt-20 py-14 sm:py-16">
        <div class="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div class="max-w-2xl">
              <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">Demonstração</p>
              <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">Entrar com uma conta de demonstração</h2>
              <p class="mt-2 text-sm leading-relaxed text-gray-600 sm:text-base">
                Palavra-passe <code class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700">demo123</code> em todas as contas.
                Os dados são fictícios e ficam guardados apenas neste navegador.
              </p>
            </div>
            <UButton color="neutral" variant="outline" icon="i-lucide-log-in" @click="loginFlow(s, router)">Entrar com e-mail</UButton>
          </div>

          <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <UCard v-for="d in demoAccounts" :key="d.user.id" :ui="{ body: 'p-4' }">
              <div class="flex items-start gap-3">
                <UAvatar :alt="d.user.name" size="md" />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-semibold text-highlighted">{{ d.user.name }}</p>
                  <p class="truncate text-xs text-muted">{{ d.user.email }}</p>
                  <p class="mt-1 truncate text-xs text-gray-600">{{ d.org }}</p>
                </div>
                <UBadge color="neutral" variant="soft" :label="d.role" />
              </div>
              <UButton color="neutral" variant="outline" block class="mt-4" icon="i-lucide-log-in" @click="enterDemo(d.user)">
                Entrar como {{ d.role === 'Administrador' ? 'administrador' : 'analista' }}
              </UButton>
            </UCard>
          </div>
          <p v-if="!demoAccounts.length" class="mt-6 text-sm text-muted">Não existem contas de demonstração activas. Reponha os dados de demonstração.</p>
        </div>
      </section>
    </main>

    <footer class="border-t border-default bg-white">
      <div class="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6">
        <div class="text-xs leading-relaxed text-muted">
          <p class="font-medium text-gray-600">KeepComply Standard</p>
          <p>Protótipo demonstrativo · dados fictícios · nenhuma informação real deve ser introduzida.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-shield" @click="enterOperator">Área do operador</UButton>
          <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-rotate-ccw" @click="resetDemo">Repor demonstração</UButton>
        </div>
      </div>
    </footer>
  </div>
</template>
