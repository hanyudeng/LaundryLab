<script setup>
import { computed, onMounted } from 'vue'
import ListEmpty from '../../components/ListEmpty.vue'
import ListPager from '../../components/ListPager.vue'
import PanelHead from '../../components/PanelHead.vue'
import TimeRangeFilter from '../../components/TimeRangeFilter.vue'
import { useListFilter } from '../../composables/useListFilter'
import { useMonitorStore } from '../../stores/monitor'
import { fullTime as time, shortTime } from '../../utils/time'

// 通報與紀錄 › 操作紀錄：後端只回傳最新 50 筆，篩選和分頁都只在這 50 筆裡進行
const monitor = useMonitorStore()
onMounted(() => monitor.load())

const actionLabels = {
  CHANGE_ROLE: '變更使用者角色',
  ASSIGN: '指派舍監管理宿舍',
  UNASSIGN: '取消舍監的宿舍指派',
  MAINTENANCE_STATUS: '變更機台維修狀態',
  CHANGE_SIGNAL_SOURCE: '變更機台訊號來源',
  CREATE_FACILITY: '新增宿舍、洗衣間或機台',
  UPDATE_FACILITY: '編輯宿舍、洗衣間或機台',
}
// 操作類型分細一點：後端的「新增／編輯設施」再依對象拆成宿舍、洗衣間、機台。
// 陣列順序就是篩選下拉選單的順序。
const categories = [
  ['CREATE_FACILITY:DORMITORIES', '新增宿舍'],
  ['CREATE_FACILITY:ROOMS', '新增洗衣間'],
  ['CREATE_FACILITY:MACHINES', '新增機台'],
  ['UPDATE_FACILITY:DORMITORIES', '編輯宿舍'],
  ['UPDATE_FACILITY:ROOMS', '編輯洗衣間'],
  ['UPDATE_FACILITY:MACHINES', '編輯機台'],
  ['MAINTENANCE_STATUS', '變更機台維修狀態'],
  ['CHANGE_SIGNAL_SOURCE', '變更機台訊號來源'],
  ['CHANGE_ROLE', '變更使用者角色'],
  ['ASSIGN', '指派舍監管理宿舍'],
  ['UNASSIGN', '取消舍監的宿舍指派'],
]
const categoryLabels = Object.fromEntries(categories)
const categoryOrder = categories.map(([key]) => key)
function categoryOf(audit) {
  return ['CREATE_FACILITY', 'UPDATE_FACILITY'].includes(audit.action) ? `${audit.action}:${audit.targetType}` : audit.action
}
// 找不到細分名稱時，退回後端原本的大分類名稱
function categoryLabel(key) {
  return categoryLabels[key] || actionLabels[key.split(':')[0]] || '其他操作'
}
const targetTypeLabels = {
  MACHINE: '機台', USER: '使用者', DORM_SUPERVISOR_ASSIGNMENT: '宿舍指派',
  DORMITORIES: '宿舍', ROOMS: '洗衣間', MACHINES: '機台',
}

const orderOf = (key) => (categoryOrder.includes(key) ? categoryOrder.indexOf(key) : categoryOrder.length)
const categoryOptions = computed(() => [...new Set(monitor.data.audits.map(categoryOf))].sort((a, b) => orderOf(a) - orderOf(b)))
const actorOptions = computed(() => [...new Set(monitor.data.audits.map(a => a.actor))])
const list = useListFilter(() => monitor.data.audits, { type: '', actor: '' },
  (a, f) => (!f.type || categoryOf(a) === f.type) && (!f.actor || a.actor === f.actor))
</script>

<template>
  <section class="data-panel">
    <PanelHead :loading="monitor.loading" :error="monitor.error" :updated-at="monitor.updatedAt" @refresh="monitor.load()">
      列出最新 50 筆操作紀錄，可依時間、操作類型和操作人篩選。
    </PanelHead>
    <TimeRangeFilter v-model:range="list.range" v-model:from="list.from" v-model:to="list.to">
      <label>操作類型
        <select v-model="list.type">
          <option value="">全部類型</option>
          <option v-for="key in categoryOptions" :key="key" :value="key">{{ categoryLabel(key) }}</option>
        </select>
      </label>
      <label>操作人
        <select v-model="list.actor">
          <option value="">全部人員</option>
          <option v-for="actor in actorOptions" :key="actor" :value="actor">{{ actor }}</option>
        </select>
      </label>
    </TimeRangeFilter>
    <p class="result-count">共 {{ list.filtered.length }} 筆</p>
    <!-- 列表區固定至少 10 筆的高度，篩選結果變多變少時卡片不會跳動 -->
    <div class="list-area audit-list">
      <ListEmpty v-if="list.dateError" error>{{ list.dateError }}</ListEmpty>
      <ListEmpty v-else-if="!monitor.data.audits.length">目前沒有紀錄</ListEmpty>
      <ListEmpty v-else-if="!list.filtered.length">沒有符合條件的紀錄</ListEmpty>
      <table v-else class="data-table audit-table">
        <thead>
          <tr><th scope="col">時間</th><th scope="col">操作人</th><th scope="col">操作</th><th scope="col">對象</th><th scope="col">原因</th></tr>
        </thead>
        <tbody>
          <tr v-for="a in list.paged" :key="a.id">
            <td class="col-time"><time :title="time(a.createdAt)">{{ shortTime(a.createdAt) }}</time></td>
            <td class="col-actor" :title="a.actor">{{ a.actor.split('@')[0] }}</td>
            <td class="col-action">{{ categoryLabel(categoryOf(a)) }}</td>
            <td class="col-target">{{ targetTypeLabels[a.targetType] || '其他對象' }} #{{ a.targetId }}</td>
            <td class="col-reason">{{ a.reason || '未填寫' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ListPager v-model:page="list.page" :page-count="list.pageCount" label="操作紀錄分頁" />
  </section>
</template>

<style scoped>
.audit-table .col-actor, .audit-table .col-target { white-space: nowrap; }
.audit-table .col-action { color: var(--navy); font-weight: 600; }
.audit-table .col-reason { overflow-wrap: anywhere; min-width: 8em; }
/* 手機兩行：「操作 · 時間」／「對象 · 操作人 · 原因」 */
@media (max-width: 700px) {
  .audit-list { min-height: 0; } /* 手機不固定：有幾筆就多高，不留空白 */
  .audit-table tr { grid-template-columns: auto auto 1fr auto; grid-template-areas: "action action action time" "target actor reason reason"; }
  .audit-table .col-action { grid-area: action; }
  .audit-table .col-target { grid-area: target; color: var(--muted); font-size: 13px; }
  .audit-table .col-actor { grid-area: actor; color: var(--muted); font-size: 13px; }
  /* 對象和操作人要整段留住寬度，不然長一點的對象（宿舍指派 #2）會壓到旁邊的操作人 */
  .audit-table .col-target, .audit-table .col-actor { min-width: max-content; }
  .audit-table .col-reason { grid-area: reason; color: var(--muted); font-size: 13px; }
  .audit-table .col-reason::before { content: '原因：'; }
}
</style>
