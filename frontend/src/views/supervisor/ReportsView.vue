<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import ListEmpty from '../../components/ListEmpty.vue'
import ListPager from '../../components/ListPager.vue'
import { useListFilter } from '../../composables/useListFilter'
import { useReportsStore } from '../../stores/reports'
import { useAuthStore } from '../../stores/auth'
import { shortTime, toDate } from '../../utils/time'

const reportsStore = useReportsStore()
const authStore = useAuthStore()
onMounted(() => reportsStore.loadReports())
const updateError = ref('')

// 目前選的案件 id，null 代表顯示列表、有值就顯示詳情
const activeId = ref(null)

const statusList = ['全部', '未處理', '處理中', '已完成']
const kindList = ['設備故障', '狀態顯示錯誤', '其他']
const sortOptions = [
  { value: 'newest', label: '回報時間（新到舊）' },
  { value: 'oldest', label: '回報時間（舊到新）' },
  { value: 'open-first', label: '處理狀態（未處理優先）' },
  { value: 'machine', label: '機台（宿舍 → 洗衣間 → 編號）' },
]
const newestFirst = (a, b) => toDate(b.createdAt) - toDate(a.createdAt)
const statusRank = { 未處理: 0, 處理中: 1, 已完成: 2 }

// 同一台機台的辨識方式：不同宿舍可能有一樣的編號，所以連宿舍、洗衣間一起看
const machineKey = (r) => `${r.dorm}・${r.room}・${r.machine}`
const byText = (a, b) => a.localeCompare(b, 'zh-Hant', { numeric: true })
const byMachine = (a, b) => byText(a.dorm, b.dorm) || byText(a.room, b.room) || byText(a.machine, b.machine)

// 依狀態、機台、問題類型篩選，再排序、分頁（一頁 10 筆）
const reportList = useListFilter(() => reportsStore.reports, { status: '全部', machine: '', kind: '', sort: 'newest' },
  (r, list) => (list.status === '全部' || r.status === list.status)
    && (!list.machine || machineKey(r) === list.machine)
    && (!list.kind || r.kind === list.kind),
  { sort: (items, list) => {
    if (list.sort === 'oldest') return [...items].sort((a, b) => newestFirst(b, a))
    // 同一台的回報排在一起，同一台裡新的在前
    if (list.sort === 'machine') return [...items].sort((a, b) => byMachine(a, b) || newestFirst(a, b))
    // 未處理 → 處理中 → 已完成，同一組裡新的在前
    if (list.sort === 'open-first') return [...items].sort((a, b) => (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9) || newestFirst(a, b))
    return [...items].sort(newestFirst)
  } })

// 從設備總覽點「待檢查」「待結案」過來時，網址會帶 ?machine=宿舍・洗衣間・編號：
// 自動選好那台、沒結案的排最上面
const route = useRoute()
function applyMachineFromLink() {
  if (typeof route.query.machine !== 'string' || !route.query.machine) return
  activeId.value = null
  reportList.status = '全部'
  reportList.kind = ''
  reportList.machine = route.query.machine
  reportList.sort = 'open-first'
}
applyMachineFromLink()
watch(() => route.query.machine, applyMachineFromLink)

// 從宿舍統計點「未處理／處理中／已完成」卡片過來時，網址會帶 ?status=處理中：直接選好那個狀態
function applyStatusFromLink() {
  const status = route.query.status
  if (typeof status !== 'string' || !statusList.includes(status)) return
  activeId.value = null
  reportList.status = status
  reportList.machine = ''
  reportList.kind = ''
}
applyStatusFromLink()
watch(() => route.query.status, applyStatusFromLink)

// 機台下拉選單：只列有回報的機台，附上「目前狀態按鈕」底下的筆數，一眼看出哪台最多人回報
const machineOptions = computed(() => {
  const groups = new Map()
  for (const r of [...reportsStore.reports].sort(byMachine)) {
    const key = machineKey(r)
    if (!groups.has(key)) groups.set(key, { key, label: `${r.dorm}・${r.room} ${r.machine}`, count: 0 })
    if (reportList.status === '全部' || r.status === reportList.status) groups.get(key).count += 1
  }
  return [...groups.values()]
})

// 根據 activeId 找出目前要顯示詳情的那一筆
const activeReport = computed(() => reportsStore.reports.find((r) => r.id === activeId.value))

// 詳情表單目前填的值
const formStatus = ref('')
const formNote = ref('')

// 點進一筆案件，把表單帶入目前的狀態跟備註
function openDetail(report) {
  activeId.value = report.id
  formStatus.value = report.status
  formNote.value = report.note
}

function backToList() {
  activeId.value = null
}

// 按下更新案件時，把表單內容存回 store，回到列表
async function handleUpdate() {
  updateError.value = ''
  try {
    await reportsStore.updateReport(activeId.value, {
    status: formStatus.value,
    note: formNote.value,
    })
    activeId.value = null
  } catch {
    updateError.value = '更新失敗，請稍後重試'
  }
}
</script>

<template>
  <div class="reports-view">
    <!-- 沒有選中案件時顯示列表 -->
    <template v-if="!activeReport">
      <div class="page-head">
        <div>
          <h1>回報處理</h1>
          <p>查看受指派宿舍的學生回報</p>
        </div>
      </div>

      <section class="list-panel">
        <div class="chip-row" role="group" aria-label="案件狀態">
          <button
            v-for="st in statusList"
            :key="st"
            type="button"
            class="chip"
            :class="{ selected: reportList.status === st }"
            :aria-pressed="reportList.status === st"
            @click="reportList.status = st"
          >
            {{ st }}
          </button>
        </div>
        <div class="filter-row">
          <label>機台編號
            <select v-model="reportList.machine">
              <option value="">全部機台</option>
              <option v-for="m in machineOptions" :key="m.key" :value="m.key">{{ m.label }}（{{ m.count }} 筆）</option>
            </select>
          </label>
          <label>問題類型
            <select v-model="reportList.kind">
              <option value="">全部類型</option>
              <option v-for="k in kindList" :key="k" :value="k">{{ k }}</option>
            </select>
          </label>
          <label>排序
            <select v-model="reportList.sort">
              <option v-for="o in sortOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </label>
        </div>

        <p v-if="reportsStore.error" role="alert">{{ reportsStore.error }} <button type="button" @click="reportsStore.loadReports()">重試</button></p>
        <p v-else-if="reportsStore.loading" role="status">載入回報中…</p>
        <template v-else>
          <p class="result-count">共 {{ reportList.filtered.length }} 筆</p>
          <!-- 列表區固定至少 10 筆的高度，篩選結果變多變少時卡片不會跳動 -->
          <div class="list-area">
            <ListEmpty v-if="reportList.filtered.length === 0">目前沒有符合條件的回報案件</ListEmpty>
            <table v-else class="data-table report-table">
              <thead>
                <tr>
                  <th scope="col">回報時間</th><th scope="col">宿舍・洗衣間</th><th scope="col">機台編號</th><th scope="col">問題類型</th>
                  <th scope="col">狀態</th><th scope="col">回報人</th><th scope="col"><span class="sr-only">操作</span></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in reportList.paged" :key="r.id" @click="openDetail(r)">
                  <td class="col-time"><time :title="r.time">{{ shortTime(r.createdAt) }}</time></td>
                  <td class="col-place">{{ r.dorm }}・{{ r.room }}</td>
                  <td class="col-machine">{{ r.machine }}</td>
                  <td class="col-kind">{{ r.kind }}</td>
                  <td class="col-status">
                    <span
                      class="report-state"
                      :class="{ pending: r.status === '未處理', running: r.status === '處理中', done: r.status === '已完成' }"
                    >{{ r.status }}</span>
                  </td>
                  <td class="col-reporter" :title="r.reporter">{{ (r.reporter || '').split('@')[0] }}</td>
                  <td class="col-action">
                    <!-- 只放 › 圖示：狀態欄已經寫了處理到哪，整列也都可以點，不用再寫「處理／查看」 -->
                    <button type="button" class="row-action" aria-label="開啟案件" title="開啟案件" @click.stop="openDetail(r)">
                      <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ListPager v-model:page="reportList.page" :page-count="reportList.pageCount" label="回報分頁" />
        </template>
      </section>
    </template>

    <!-- 有選中案件時顯示兩欄詳情 -->
    <template v-else>
      <div class="page-head">
        <button type="button" class="back" @click="backToList">‹ 返回回報列表</button>
        <span
          class="report-state"
          :class="{
            pending: activeReport.status === '未處理',
            running: activeReport.status === '處理中',
            done: activeReport.status === '已完成',
          }"
        >
          {{ activeReport.status }}
        </span>
      </div>

      <div class="case-layout">
        <section class="panel">
          <h2>回報內容</h2>
          <dl class="case-info">
            <dt>回報人</dt>
            <dd>{{ activeReport.reporter }}</dd>
            <dt>機台位置</dt>
            <dd>{{ activeReport.dorm }}・{{ activeReport.room }}・{{ activeReport.machine }}</dd>
            <dt>問題類型</dt>
            <dd>{{ activeReport.kind }}</dd>
            <dt>原始說明</dt>
            <dd>{{ activeReport.desc }}</dd>
            <dt v-if="activeReport.hasPhoto">照片</dt>
            <dd v-if="activeReport.hasPhoto"><img class="report-photo" :src="`/api/reports/${activeReport.id}/photo`" alt="問題回報照片" /></dd>
            <dt>回報時間</dt>
            <dd>{{ activeReport.time }}</dd>
          </dl>
        </section>

        <section class="panel">
          <h2>處理案件</h2>
          <form class="case-form" @submit.prevent="handleUpdate">
            <label for="case-status">案件狀態</label>
            <select id="case-status" v-model="formStatus">
              <option>未處理</option>
              <option>處理中</option>
              <option>已完成</option>
            </select>

            <label for="case-note">處理說明</label>
            <textarea
              id="case-note"
              v-model="formNote"
              placeholder="填寫檢查結果或處理方式"
            ></textarea>

            <div class="sub">處理人：{{ authStore.email }}</div>
            <p v-if="updateError" role="alert">{{ updateError }}</p>

            <div class="btn-row">
              <button class="btn" type="submit">更新案件</button>
            </div>
          </form>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.report-photo { display: block; max-width: 100%; max-height: 360px; object-fit: contain; border-radius: 10px; margin-top: 10px; }
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.page-head h1 {
  font-size: 25px;
  color: var(--navy);
  margin: 0;
}

.page-head p {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 13px;
}

.back {
  border: 0;
  background: transparent;
  color: var(--blue);
  cursor: pointer;
  font-weight: 600;
  padding: 0;
  font-size: 14px;
}

/* 回報列表外框，跟管理員的列表同一種樣式 */
.list-panel {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 18px;
  min-width: 0;
}


/* 列表區至少 10 筆的高度（表頭 + 10 行），沒資料時訊息置中 */
.list-area { min-height: 588px; display: flex; flex-direction: column; }

/* 回報表格：電腦上一筆一行，整行可以點 */
.report-table td { vertical-align: middle; white-space: nowrap; }
.report-table tbody tr { cursor: pointer; }
.report-table tbody tr:hover td { background: #f5f9fc; }
.report-table .col-place { white-space: normal; }
.report-table .col-action { text-align: right; }
/* 列尾的 › 圖示：平常淡灰，滑到這一列時變深色，提示可以點進去 */
.row-action { display: inline-grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--muted); cursor: pointer; }
.row-action .material-symbols-outlined { font-size: 22px; }
.report-table tbody tr:hover .row-action, .row-action:focus-visible { color: var(--navy); }
.row-action:hover { background: #e8f1f8; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }


/* 手機太窄：表頭藏起來，每筆變成三行 */
@media (max-width: 700px) {
  .list-area { min-height: 0; } /* 手機不固定：有幾筆就多高，不留空白 */
  .report-table tr {
    display: grid;
    grid-template-columns: auto auto 1fr auto;
    grid-template-areas: "machine kind status time" "place place place action" "reporter reporter reporter action";
    gap: 3px 10px;
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
  }
  .report-table tbody tr:hover td { background: transparent; }
  .report-table .col-machine { grid-area: machine; }
  .report-table .col-kind { grid-area: kind; }
  .report-table .col-status { grid-area: status; }
  .report-table .col-place { grid-area: place; color: var(--muted); font-size: 13px; }
  .report-table .col-reporter { grid-area: reporter; color: var(--muted); font-size: 13px; }
  .report-table .col-reporter::before { content: '回報人：'; }
  .report-table .col-action { grid-area: action; align-self: center; }
}

/* 狀態小標籤，列表跟詳情頁共用 */
.report-state {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--sky);
  color: var(--blue);
  white-space: nowrap;
}

.report-state.pending {
  background: #fff3d8;
  color: var(--yellow);
}

.report-state.running {
  background: #e7f1fb;
  color: #286da7;
}

.report-state.done {
  background: #e6f5ef;
  color: var(--green);
}

/* 案件詳情：左右兩欄排版，左邊內容寬一點 */
.case-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(290px, 0.75fr);
  gap: 18px;
}
/* 手機太窄放不下左右兩欄：回報內容在上、處理案件在下（要寫在上面那條後面才蓋得過去） */
@media (max-width: 700px) {
  .case-layout { grid-template-columns: minmax(0, 1fr); }
}

.panel {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  box-shadow: var(--shadow);
  padding: 20px;
}

.panel h2 {
  font-size: 17px;
  color: var(--navy);
  margin: 0 0 16px;
}

/* 回報內容那個左欄的定義清單 */
.case-info {
  display: grid;
  grid-template-columns: 90px 1fr;
  gap: 12px 16px;
}

.case-info dt {
  color: var(--muted);
  font-size: 13px;
}

.case-info dd {
  margin: 0;
  font-weight: 500;
}

.case-form label {
  display: block;
  font-weight: 600;
  color: #40566a;
  margin: 14px 0 6px;
}

.case-form select,
.case-form textarea {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 11px 12px;
  background: #fff;
  color: var(--text);
  font: inherit;
}

.case-form textarea {
  min-height: 120px;
  resize: vertical;
}

.case-form .sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 12px;
}

.btn-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.btn {
  border: 0;
  border-radius: 10px;
  background: var(--navy);
  color: #fff;
  padding: 10px 16px;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}
</style>
