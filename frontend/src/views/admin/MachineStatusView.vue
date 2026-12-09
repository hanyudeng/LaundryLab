<script setup>
import { computed, onMounted, watch } from 'vue'
import ListEmpty from '../../components/ListEmpty.vue'
import ListPager from '../../components/ListPager.vue'
import PanelHead from '../../components/PanelHead.vue'
import { useListFilter } from '../../composables/useListFilter'
import { useMonitorStore } from '../../stores/monitor'
import { fullTime as time, shortTime, toDate } from '../../utils/time'

// 狀態總覽 › 機台狀態：預設列出全部機台，可依宿舍、洗衣間、狀態篩選和排序
const monitor = useMonitorStore()
onMounted(() => monitor.load())

function state(machine) {
  if (!machine.active) return '已停用'
  if (machine.managementStatus === 'MAINTENANCE') return '維修中'
  if (Number(machine.openReports) > 0) return '待檢查'
  if (machine.cycleStatus) return '使用中'
  return '可用'
}
const stateClass = { 可用: 'ok', 使用中: 'running', 待檢查: 'pending', 維修中: 'repair', 已停用: 'off' }
const machineStates = ['可用', '使用中', '待檢查', '維修中', '已停用']
const sortOptions = [
  { value: 'location', label: '位置（宿舍 → 洗衣間 → 機台）' },
  { value: 'signal-oldest', label: '最後訊號時間（舊到新）' },
  { value: 'reports', label: '未結案回報數（多到少）' },
]

const dormitories = computed(() => [...new Map(monitor.data.machines.map(m => [m.dormitoryId, { id: m.dormitoryId, name: m.dormitory }])).values()])
const list = useListFilter(() => monitor.data.machines, { dorm: '', room: '', status: '', sort: 'location' },
  (m, f) => (!f.dorm || String(m.dormitoryId) === f.dorm)
    && (!f.room || String(m.roomId) === f.room)
    && (!f.status || state(m) === f.status),
  { sort: (items, f) => {
    // 從來沒收過訊號的排最前面，其次是最後訊號最舊的
    const signalTime = (m) => (m.lastSignalAt ? toDate(m.lastSignalAt).getTime() : -Infinity)
    if (f.sort === 'signal-oldest') return [...items].sort((a, b) => signalTime(a) - signalTime(b))
    if (f.sort === 'reports') return [...items].sort((a, b) => Number(b.openReports) - Number(a.openReports))
    return items // 後端已經照宿舍 → 洗衣間 → 機台排好
  } })
// 洗衣間選單只列出選定宿舍的洗衣間；換宿舍時洗衣間回到「全部」
const rooms = computed(() => [...new Map(monitor.data.machines
  .filter(m => String(m.dormitoryId) === list.dorm)
  .map(m => [m.roomId, { id: m.roomId, name: m.room }])).values()])
watch(() => list.dorm, () => { list.room = '' })
</script>

<template>
  <section class="data-panel">
    <PanelHead :loading="monitor.loading" :error="monitor.error" :updated-at="monitor.updatedAt" @refresh="monitor.load()">
      最後訊號是最近收到的事件；沒有心跳訊號時，不能單靠時間判定設備已斷線。
    </PanelHead>
    <div class="filter-row">
      <label>宿舍
        <select v-model="list.dorm">
          <option value="">全部宿舍</option>
          <option v-for="d in dormitories" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
        </select>
      </label>
      <label>洗衣間
        <select v-model="list.room" :disabled="!list.dorm">
          <option value="">全部洗衣間</option>
          <option v-for="r in rooms" :key="r.id" :value="String(r.id)">{{ r.name }}</option>
        </select>
      </label>
      <label>狀態
        <select v-model="list.status">
          <option value="">全部狀態</option>
          <option v-for="st in machineStates" :key="st" :value="st">{{ st }}</option>
        </select>
      </label>
      <label>排序
        <select v-model="list.sort">
          <option v-for="o in sortOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
    </div>
    <p class="result-count">共 {{ list.filtered.length }} 台</p>
    <!-- 列表區固定至少 10 筆的高度，篩選結果變多變少時卡片不會跳動 -->
    <div class="list-area machine-list">
      <ListEmpty v-if="!monitor.data.machines.length">目前沒有機台</ListEmpty>
      <ListEmpty v-else-if="!list.filtered.length">沒有符合條件的機台</ListEmpty>
      <table v-else class="data-table machine-table">
        <thead>
          <tr><th scope="col">宿舍・洗衣間</th><th scope="col">機台</th><th scope="col">狀態</th><th scope="col">預計結束</th><th scope="col">最後訊號</th><th scope="col">未結案回報</th></tr>
        </thead>
        <tbody>
          <tr v-for="m in list.paged" :key="m.id">
            <td class="col-place">{{ m.dormitory }}・{{ m.room }}</td>
            <td class="col-machine">{{ m.code }}</td>
            <td class="col-status"><span class="state-tag" :class="stateClass[state(m)]">{{ state(m) }}</span></td>
            <td class="col-end">
              <time v-if="m.cycleStatus && m.estimatedEndAt" :title="time(m.estimatedEndAt)">{{ shortTime(m.estimatedEndAt) }}</time>
              <span v-else class="muted">—</span>
            </td>
            <td class="col-signal-at">
              <time v-if="m.lastSignalAt" :title="time(m.lastSignalAt)">{{ shortTime(m.lastSignalAt) }}</time>
              <span v-else class="muted">尚無訊號</span>
            </td>
            <td class="col-reports" :class="{ alert: Number(m.openReports) > 0 }">{{ m.openReports }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ListPager v-model:page="list.page" :page-count="list.pageCount" label="機台狀態分頁" />
  </section>
</template>

<style scoped>
/* 狀態標籤讓每行高 1px，十行要多留一點 */
.machine-list { min-height: 473px; }
.machine-table .col-end, .machine-table .col-signal-at { white-space: nowrap; font-variant-numeric: tabular-nums; }
.machine-table .col-reports { font-variant-numeric: tabular-nums; }
.machine-table .col-reports.alert { color: var(--red); font-weight: 700; }
.muted { color: var(--muted); }
/* 手機三行：「機台 · 狀態 · 預計結束」／「宿舍・洗衣間」／「最後訊號 · 未結案回報」 */
@media (max-width: 700px) {
  .machine-list { min-height: 0; } /* 手機不固定：有幾筆就多高，不留空白 */
  .machine-table tr { grid-template-columns: auto 1fr auto; grid-template-areas: "machine status end" "place place place" "signal signal reports"; }
  .machine-table .col-machine { grid-area: machine; }
  .machine-table .col-status { grid-area: status; }
  .machine-table .col-end { grid-area: end; text-align: right; font-size: 13px; color: var(--muted); }
  .machine-table .col-end time::before { content: '預計 '; }
  .machine-table .col-end .muted { display: none; }
  .machine-table .col-place { grid-area: place; color: var(--muted); font-size: 13px; }
  .machine-table .col-signal-at { grid-area: signal; color: var(--muted); font-size: 13px; }
  .machine-table .col-signal-at::before { content: '最後訊號：'; }
  .machine-table .col-reports { grid-area: reports; text-align: right; color: var(--muted); font-size: 13px; }
  .machine-table .col-reports::before { content: '未結案回報 '; }
}
</style>
