<script setup>
import { computed, onMounted } from 'vue'
import ListEmpty from '../../components/ListEmpty.vue'
import ListPager from '../../components/ListPager.vue'
import PanelHead from '../../components/PanelHead.vue'
import TimeRangeFilter from '../../components/TimeRangeFilter.vue'
import { useListFilter } from '../../composables/useListFilter'
import { useMonitorStore } from '../../stores/monitor'
import { fullTime as time, shortTime } from '../../utils/time'

// 狀態總覽 › 訊號異常：後端只回傳最新 30 筆被擋下的訊號（時間是正確的國際標準時間）
const monitor = useMonitorStore()
onMounted(() => monitor.load())

// 這裡是「接收訊號」，不是已經發生的事，所以叫開始訊號而不是開始洗程
const signalTypeLabels = { START: '開始訊號', COMPLETE: '結束訊號' }
const visibleSignals = computed(() => monitor.data.signals.filter(s => s.type !== 'FAULT'))
const signalReasonLabels = {
  NO_ACTIVE_CYCLE: '目前沒有進行中的洗程，無法結束',
  CYCLE_ALREADY_ACTIVE: '已有進行中的洗程，不能重複開始',
  SOURCE_MISMATCH: '訊號來源與機台設定不符',
  MACHINE_DISABLED: '機台已停用，未接受訊號',
  OPEN_ISSUE_REPORT: '機台有未結案回報，不能開始新洗程',
  MACHINE_IN_MAINTENANCE: '機台維修中，不能開始新洗程',
}
const reasonOrder = Object.keys(signalReasonLabels)
const reasonOptions = computed(() => [...new Set(visibleSignals.value.map(s => s.reason))]
  .sort((a, b) => (reasonOrder.indexOf(a) + 1 || 99) - (reasonOrder.indexOf(b) + 1 || 99)))

const list = useListFilter(() => visibleSignals.value, { type: '', reason: '' },
  (s, f) => (!f.type || s.type === f.type) && (!f.reason || s.reason === f.reason),
  { timeOf: (s) => s.receivedAt })
</script>

<template>
  <section class="data-panel">
    <PanelHead :loading="monitor.loading" :error="monitor.error" :updated-at="monitor.updatedAt" @refresh="monitor.load()">
      列出最新 30 筆被系統擋下的訊號，可依時間、接收訊號和異常原因篩選。
    </PanelHead>
    <TimeRangeFilter v-model:range="list.range" v-model:from="list.from" v-model:to="list.to">
      <label>接收訊號
        <select v-model="list.type">
          <option value="">全部訊號</option>
          <option v-for="(label, key) in signalTypeLabels" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label>異常原因
        <select v-model="list.reason">
          <option value="">全部原因</option>
          <option v-for="reason in reasonOptions" :key="reason" :value="reason">{{ signalReasonLabels[reason] || '其他異常原因' }}</option>
        </select>
      </label>
    </TimeRangeFilter>
    <p class="result-count">共 {{ list.filtered.length }} 筆</p>
    <!-- 列表區固定至少 10 筆的高度，篩選結果變多變少時卡片不會跳動 -->
    <div class="list-area signal-list">
      <ListEmpty v-if="list.dateError" error>{{ list.dateError }}</ListEmpty>
      <ListEmpty v-else-if="!visibleSignals.length">目前沒有紀錄</ListEmpty>
      <ListEmpty v-else-if="!list.filtered.length">沒有符合條件的紀錄</ListEmpty>
      <table v-else class="data-table signal-table">
        <thead>
          <tr><th scope="col">時間</th><th scope="col">機台</th><th scope="col">接收訊號</th><th scope="col">異常原因</th></tr>
        </thead>
        <tbody>
          <tr v-for="s in list.paged" :key="`${s.eventId}-${s.receivedAt}`">
            <td class="col-time"><time :title="time(s.receivedAt)">{{ shortTime(s.receivedAt) }}</time></td>
            <td class="col-machine">{{ s.code }}</td>
            <td class="col-signal">{{ signalTypeLabels[s.type] || '其他訊號' }}</td>
            <td class="col-reason">{{ signalReasonLabels[s.reason] || '其他異常原因' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ListPager v-model:page="list.page" :page-count="list.pageCount" label="訊號異常分頁" />
  </section>
</template>

<style scoped>
.signal-table .col-signal { white-space: nowrap; }
.signal-table .col-reason { overflow-wrap: anywhere; }
/* 手機兩行：「機台 · 訊號 · 時間」／「異常原因」 */
@media (max-width: 700px) {
  .signal-list { min-height: 0; } /* 手機不固定：有幾筆就多高，不留空白 */
  .signal-table tr { grid-template-columns: auto 1fr auto; grid-template-areas: "machine signal time" "reason reason reason"; }
  .signal-table .col-machine { grid-area: machine; }
  .signal-table .col-signal { grid-area: signal; }
  .signal-table .col-reason { grid-area: reason; color: var(--muted); font-size: 13px; }
}
</style>
