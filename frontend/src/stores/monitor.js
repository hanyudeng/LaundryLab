import { defineStore } from 'pinia'
import http from '../api/http'

// 後端 /api/admin/monitor 一次給四包資料（機台、被擋訊號、未結案回報、操作紀錄），
// 管理員「狀態總覽」和「通報與紀錄」底下的分頁共用這一份。
export const useMonitorStore = defineStore('monitor', {
  state: () => ({
    data: { machines: [], signals: [], reports: [], audits: [] },
    loading: false,
    error: '',
    updatedAt: null, // 最後一次成功拿到資料的時間，畫面上顯示「最後更新 18:32」
  }),
  actions: {
    async load() {
      this.loading = true
      try {
        this.data = (await http.get('/api/admin/monitor')).data
        this.error = ''
        this.updatedAt = new Date()
      } catch {
        this.error = '無法取得資料，請稍後再試'
      } finally {
        this.loading = false
      }
    },
  },
})
