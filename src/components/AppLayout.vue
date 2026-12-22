<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '../stores/app.js'
import { pageTitle } from '../lib/page.js'
import StatusBadge from './StatusBadge.vue'

const s = useApp()
const route = useRoute()
const router = useRouter()
const KC = window.KC

const mobileOpen = ref(false)
const collapsed = ref(false)
const isDesktop = ref(false)
const syncViewport = () => { isDesktop.value = window.innerWidth >= 1024 }
onMounted(() => {
  syncViewport()
  window.addEventListener('resize', syncViewport)
})
onUnmounted(() => window.removeEventListener('resize', syncViewport))

const toggleNav = () => {
  if (isDesktop.value) collapsed.value = !collapsed.value
  else mobileOpen.value = !mobileOpen.value
}

const title = computed(() => pageTitle.value || route.meta.title || 'KeepComply')
const tenant = computed(() => (s.user ? s.db.tenants.find(t => t.id === s.user.t) : null))
const subState = computed(() => (tenant.value ? KC.state(tenant.value) : ''))

const userInitials = computed(() => {
  const n = s.user?.name || 'Operador'
  return n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
})

/* Navegação agrupada por área */
const navItems = computed(() => {
  const link = (to, label, icon) => ({
    to, label, icon,
    activeClass: 'before:bg-primary/10 font-semibold',
    inactiveClass: 'before:bg-transparent hover:before:bg-gray-200/70'
  })
  if (s.operator) {
    return [
      { type: 'label', label: 'Operação' },
      link('/operador', 'Painel do operador', 'i-lucide-layout-dashboard'),
      { type: 'label', label: 'Conformidade' },
      link('/listas', 'Listas', 'i-lucide-library'),
      link('/auditoria', 'Auditoria', 'i-lucide-scroll-text')
    ]
  }
  const groups = [
    {
      label: 'Operação',
      items: [
        link('/painel', 'Painel', 'i-lucide-layout-dashboard'),
        link('/clientes', 'Clientes', 'i-lucide-users'),
        link('/consultas', 'Consultas', 'i-lucide-scan-search'),
        link('/diligencias', 'Diligências', 'i-lucide-shield-alert')
      ]
    },
    {
      label: 'Conformidade',
      items: [
        link('/listas', 'Listas', 'i-lucide-library'),
        link('/auditoria', 'Auditoria', 'i-lucide-scroll-text')
      ]
    }
  ]
  if (s.user?.role === 'Administrador') {
    groups.push({
      label: 'Administração',
      items: [
        link('/utilizadores', 'Utilizadores', 'i-lucide-user-cog'),
        link('/subscricao', 'Subscrição', 'i-lucide-credit-card'),
        link('/configuracoes', 'Configurações', 'i-lucide-settings')
      ]
    })
  }
  const out = []
  groups.forEach(g => {
    out.push({ type: 'label', label: g.label })
    out.push(...g.items)
  })
  return out
})

const navUi = {
  label: 'px-2.5 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400',
  link: 'px-2.5 py-2 before:inset-x-0 before:inset-y-px before:transition-colors'
}

function logout() {
  s.run(() => {
    KC.log('Fim de sessão', 'Sessão')
    s.db.s = null
  })
  router.push('/')
}

const accountMenu = computed(() => [
  { type: 'label', label: s.operator ? 'Operador KeepComply' : `${s.user.name} · ${s.user.email}` },
  { label: 'Sair', icon: 'i-lucide-log-out', onSelect: logout }
])

/* Alertas de KYC, subscrição ou operação para o sino do cabeçalho */
const notifications = computed(() => {
  if (s.operator) {
    const list = []
    s.db.tenants.forEach(t => {
      const st = KC.state(t)
      if (st === 'Suspenso' || st === 'Em tolerância') list.push({ id: 't' + t.id, text: `${t.name} — ${st}`, to: '/operador', payment: st })
    })
    s.db.pays.forEach(p => {
      if (p.state === 'Pendente' && KC.now() <= p.expires) list.push({ id: 'p' + p.id, text: `Pagamento pendente · ${p.ref}`, to: '/operador', payment: 'Pendente' })
    })
    return list
  }
  if (!s.user) return []
  const list = []
  KC.mine('clients').filter(c => c.active).forEach(c => {
    KC.kyc.info(c).alerts.forEach((a, i) => list.push({
      id: c.id + '-' + i,
      text: a.text,
      client: c.name,
      to: '/clientes/' + c.id,
      severity: a.type === 'erro' ? 'error' : 'warning'
    }))
  })
  const st = subState.value
  if (st && st !== 'Pago') list.unshift({
    id: 'sub', text: `Subscrição: ${st}. Regularize o pagamento.`,
    to: s.user.role === 'Administrador' ? '/subscricao' : '/painel', payment: st
  })
  return list
})

function openNotification(n, close) {
  close()
  router.push(n.to)
}
</script>

<template>
  <UDashboardGroup>
    <UDashboardSidebar
      v-model:open="mobileOpen"
      v-model:collapsed="collapsed"
      collapsible
      :default-size="16"
      :min-size="12"
      :max-size="22"
      :ui="{ root: 'bg-gray-50', header: 'border-b border-default', body: 'py-4 gap-2', footer: 'border-t border-default py-3' }"
    >
      <template #header="{ collapsed: isCollapsed }">
        <RouterLink to="/" class="flex min-w-0 items-center gap-2.5" :class="isCollapsed ? 'mx-auto' : ''" aria-label="KeepComply Standard">
          <span class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
            <UIcon name="i-lucide-shield-check" class="size-5" />
          </span>
          <span v-if="!isCollapsed" class="min-w-0 leading-tight">
            <span class="block truncate text-base font-semibold text-highlighted">KeepComply</span>
            <span class="block text-[10px] font-medium uppercase tracking-[0.18em] text-gray-400">Standard</span>
          </span>
        </RouterLink>
      </template>

      <template #default="{ collapsed: isCollapsed }">
        <UNavigationMenu
          :items="navItems"
          orientation="vertical"
          :collapsed="isCollapsed"
          :tooltip="isCollapsed"
          :ui="navUi"
        />
      </template>

      <template #footer="{ collapsed: isCollapsed }">
        <UDropdownMenu
          v-if="!isCollapsed"
          :items="accountMenu"
          :content="{ align: 'end', side: 'top', sideOffset: 8 }"
          class="w-full"
        >
          <button type="button" class="flex w-full items-center rounded-md p-1.5 text-left transition-colors hover:bg-gray-200/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            <UUser
              :name="s.operator ? 'Operador KeepComply' : s.user.name"
              :description="s.operator ? 'Operação' : s.user.role"
              :avatar="{ alt: s.operator ? 'Operador KeepComply' : s.user.name }"
              size="sm"
              :ui="{ root: 'w-full', name: 'truncate text-sm', description: 'truncate text-xs' }"
            />
            <UIcon name="i-lucide-chevrons-up-down" class="ms-auto size-4 shrink-0 text-gray-400" />
          </button>
        </UDropdownMenu>
        <UDropdownMenu v-else :items="accountMenu" :content="{ align: 'start', side: 'top' }">
          <button type="button" class="flex size-9 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-300" aria-label="Conta">
            {{ userInitials }}
          </button>
        </UDropdownMenu>
      </template>
    </UDashboardSidebar>

    <div class="flex min-w-0 flex-1 flex-col overflow-hidden bg-white">
      <UHeader
        :toggle="false"
        :ui="{ root: 'shrink-0 bg-white', container: 'max-w-none px-4 sm:px-6' }"
      >
        <template #left>
          <div class="flex min-w-0 items-center gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              :icon="isDesktop ? (collapsed ? 'i-lucide-panel-left-open' : 'i-lucide-panel-left-close') : 'i-lucide-menu'"
              :aria-label="isDesktop ? (collapsed ? 'Expandir menu' : 'Recolher menu') : 'Abrir menu'"
              @click="toggleNav"
            />
            <h1 class="truncate text-base font-semibold text-highlighted sm:text-lg">{{ title }}</h1>
          </div>
        </template>

        <template #right>
          <div class="flex items-center gap-2 sm:gap-3">
            <div v-if="s.user && tenant" class="hidden min-w-0 flex-col items-end leading-tight md:flex">
              <span class="max-w-56 truncate text-sm font-medium text-highlighted">{{ tenant.name }}</span>
              <StatusBadge kind="payment" :value="subState" variant="soft" />
            </div>
            <UBadge v-else-if="s.operator" color="neutral" variant="soft" label="Operador" class="hidden sm:inline-flex" />

            <div class="relative">
              <UPopover :content="{ align: 'end', sideOffset: 8 }">
                <UButton color="neutral" variant="ghost" icon="i-lucide-bell" aria-label="Notificações" />
                <template #content="{ close }">
                  <div class="w-80 max-w-[calc(100vw-2rem)]">
                    <div class="flex items-center justify-between border-b border-default px-4 py-3">
                      <p class="text-sm font-semibold text-highlighted">Notificações</p>
                      <UBadge v-if="notifications.length" color="neutral" variant="soft" :label="String(notifications.length)" />
                    </div>
                    <div v-if="notifications.length" class="max-h-80 overflow-y-auto p-2">
                      <button
                        v-for="n in notifications.slice(0, 8)"
                        :key="n.id"
                        type="button"
                        class="flex w-full items-start gap-2.5 rounded-md px-2 py-2 text-left hover:bg-gray-50"
                        @click="openNotification(n, close)"
                      >
                        <StatusBadge v-if="n.payment" kind="payment" :value="n.payment" />
                        <UBadge v-else :color="n.severity === 'error' ? 'error' : 'warning'" variant="subtle" :label="n.severity === 'error' ? 'Erro' : 'Aviso'" />
                        <span class="min-w-0 text-xs text-gray-600">
                          <span v-if="n.client" class="block font-medium text-highlighted">{{ n.client }}</span>
                          {{ n.text }}
                        </span>
                      </button>
                      <p v-if="notifications.length > 8" class="px-2 py-1.5 text-xs text-muted">+ {{ notifications.length - 8 }} outro(s) alerta(s)</p>
                    </div>
                    <p v-else class="px-4 py-6 text-center text-sm text-muted">Sem notificações.</p>
                  </div>
                </template>
              </UPopover>
              <span
                v-if="notifications.length"
                class="pointer-events-none absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-white"
              >{{ notifications.length > 9 ? '9+' : notifications.length }}</span>
            </div>
          </div>
        </template>
      </UHeader>

      <main class="flex-1 overflow-y-auto overflow-x-hidden">
        <div class="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          <slot />
        </div>
      </main>
    </div>
  </UDashboardGroup>
</template>
