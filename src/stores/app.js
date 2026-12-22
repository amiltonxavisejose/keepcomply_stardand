import { defineStore } from 'pinia'
const KC = () => window.KC

export const useApp = defineStore('app', {
  state: () => ({ db: null, ready: false, form: null, confirmBox: null, msg: null }),
  getters: {
    user: s => s.db?.users.find(u => u.id === s.db.s?.u),
    operator: s => !!s.db?.s?.op
  },
  actions: {
    async init() {
      if (this.ready) return
      try {
        this.db = await KC().load()
        KC().db = this.db
      } finally {
        this.ready = true
      }
    },
    /* toda a escrita passa por aqui: executa, grava no IndexedDB e notifica */
    run(fn, ok) {
      try {
        fn()
        if (ok) this.msg = { title: ok, color: 'success' }
      } catch (e) {
        this.msg = { title: e.message, color: 'error' }
        return false
      } finally {
        KC().save()
      }
      return true
    },
    ask(title, fields, ok, help = '', opts = {}) {
      this.form = { title, fields, ok, help, ...opts }
    },
    confirm({ title, message, confirmLabel = 'Confirmar', color = 'error', onConfirm, success }) {
      this.confirmBox = { title, message, confirmLabel, color, onConfirm, success }
    },
    closeConfirm() {
      this.confirmBox = null
    },
    reset() {
      KC().reset()
      this.db = KC().db
      this.msg = { title: 'Dados de demonstração repostos.', color: 'success' }
    }
  }
})
