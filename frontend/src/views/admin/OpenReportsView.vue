<script setup>
import { onMounted } from 'vue'
import ListEmpty from '../../components/ListEmpty.vue'
import ListPager from '../../components/ListPager.vue'
import PanelHead from '../../components/PanelHead.vue'
import { useListFilter } from '../../composables/useListFilter'
import { useMonitorStore } from '../../stores/monitor'
import { fullTime as time, shortTime, toDate } from '../../utils/time'

// 通報與紀錄 › 問題回報：目前先列出未結案回報（後端只回傳最新 30 筆），之後再改成可以處理回報的完整頁面
const monitor = useMonitorStore()
onMounted(() => monitor.load())

const statusLabels = { OPEN: '未處理', IN_PROGRESS: '處理中', RESOLVED: '已完成' }
const kindLabels = { FAULT: '設備故障', STATUS_MISMATCH: '狀態顯示錯誤', OTHER: '其他' }
const sortOptions = [
  { value: 'newest', label: '回報時間（新到舊）' },
  { value: 'oldest', label: '回報時間（舊到新）' },
  { value: 'open-first', label: '處理狀態（未處理優先）' },
]
const newestFirst = (a, b) => toDate(b.createdAt) - toDate(a.createdAt)
const list = useListFilter(() => monitor.data.reports, { status: '', kind: '', sort: 'newest' },
  (r, f) => (!f.status || r.status === f.status) && (!f.kind || r.issueType === f.kind),
  { sort: (items, f) => {
    if (f.sort === 'oldest') return [...items].sort((a, b) => newestFirst(b, a))
    // 未處理排前面、處理中排後面，同一組裡一樣新的在前
    if (f.sort === 'open-first') return [...items].sort((a, b) => (a.status === 'OPEN' ? 0 : 1) - (b.status === 'OPEN' ? 0 : 1) || newestFirst(a, b))
    return [...items].sort(newestFirst)
  } })
</script>

<template>
  <section class="data-panel">
    <PanelHead :loading="monitor.loading" :error="monitor.error" :updated-at="monitor.updatedAt" @refresh="monitor.load()">
      列出最新 30 筆還沒結案的回報，可依狀態、問題類型篩選和排序。
    </PanelHead>
    <div class="filter-row">
      <label>狀態
        <select v-model="list.status">
          <option value="">全部</option>
          <option value="OPEN">未處理</option>
          <option value="IN_PROGRESS">處理中</option>
        </select>
      </label>
      <label>問題類型
        <select v-model="list.kind">
          <option value="">全部類型</option>
          <option v-for="(label, key) in kindLabels" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label>排序
        <select v-model="list.sort">
          <option v-for="o in sortOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
    </div>
    <p class="result-count">共 {{ list.filtered.length }} 筆</p>
    <!-- 列表區固定至少 10 筆的高度，篩選結果變多變少時卡片不會跳動 -->
    <div class="list-area report-list">
      <ListEmpty v-if="!monitor.data.reports.length">目前沒有未結案回報</ListEmpty>
      <ListEmpty v-else-if="!list.filtered.length">沒有符合條件的回報</ListEmpty>
      <table v-else class="data-table report-table">
        <thead>
          <tr><th scope="col">回報時間</th><th scope="col">機台</th><th scope="col">問題類型</th><th scope="col">狀態</th><th scope="col">說明</th><th scope="col">處理者</th><th scope="col">照片</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in list.paged" :key="r.id">
            <td class="col-time"><time :title="time(r.createdAt)">{{ shortTime(r.createdAt) }}</time></td>
            <td class="col-machine">{{ r.code }}</td>
            <td class="col-kind">{{ kindLabels[r.issueType] || '其他' }}</td>
            <td class="col-status"><span class="state-tag" :class="{ pending: r.status === 'OPEN', running: r.status === 'IN_PROGRESS' }">{{ statusLabels[r.status] || r.status }}</span></td>
            <td class="col-desc">{{ r.description }}</td>
            <td class="col-handler" :title="r.handler || ''">{{ r.handler ? r.handler.split('@')[0] : '尚未指派' }}</td>
            <td class="col-photo">
              <a v-if="r.hasPhoto" :href="`/api/reports/${r.id}/photo`" target="_blank" rel="noopener">查看照片</a>
              <span v-else class="muted">無</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <ListPager v-model:page="list.page" :page-count="list.pageCount" label="問題回報分頁" />
  </section>
</template>

<style scoped>
/* 狀態標籤讓每行高 1px，十行要多留一點 */
.report-list { min-height: 473px; }
.report-table .col-kind, .report-table .col-status, .report-table .col-handler, .report-table .col-photo { white-space: nowrap; }
.report-table .col-desc { overflow-wrap: anywhere; min-width: 10em; }
.report-table .col-photo a { color: var(--navy); font-weight: 600; }
.muted { color: var(--muted); }
/* 手機三行：「機台 · 類型 · 狀態 · 時間」／「說明」／「處理者 · 照片」 */
@media (max-width: 700px) {
  .report-list { min-height: 0; } /* 手機不固定：有幾筆就多高，不留空白 */
  .report-table tr { grid-template-columns: auto auto 1fr auto; grid-template-areas: "machine kind status time" "desc desc desc desc" "handler handler handler photo"; }
  .report-table .col-machine { grid-area: machine; }
  .report-table .col-kind { grid-area: kind; }
  .report-table .col-status { grid-area: status; }
  .report-table .col-desc { grid-area: desc; }
  .report-table .col-handler { grid-area: handler; color: var(--muted); font-size: 13px; }
  .report-table .col-handler::before { content: '處理者：'; }
  .report-table .col-photo { grid-area: photo; font-size: 13px; text-align: right; }
}
</style>
