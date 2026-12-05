<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useMachinesStore } from '../../stores/machines'
import { useReportsStore } from '../../stores/reports'
import http from '../../api/http'

const router = useRouter()
const machinesStore = useMachinesStore()
const reportsStore = useReportsStore()
const stats = ref({ popularHours: [], machineUsage: [], oldestOpenHours: -1 })
const statsError = ref('')
async function loadStats() {
  try {
    const { data } = await http.get('/api/supervisor/stats')
    stats.value = { popularHours: data.hours || [], machineUsage: data.machines || [] }
    statsError.value = ''
  } catch { statsError.value = '無法取得統計資料' }
}
onMounted(() => { machinesStore.loadMachines(); reportsStore.loadReports(); loadStats() })

const reportStatusDefs = [
  { status: '未處理', icon: 'warning' },
  { status: '處理中', icon: 'schedule' },
  { status: '已完成', icon: 'task_alt' },
]

// 狀態文字對應圖示底色的 class
const statusColorMap = {
  可用: 'available',
  使用中: 'running',
  待確認: 'pending',
  維修中: 'maintenance',
  未處理: 'pending',
  處理中: 'running',
  已完成: 'done',
  待處理異常: 'pending',
}

function statusIconClass(status) {
  return statusColorMap[status]
}

// 依狀態算出機台數量
const machineCounts = computed(() => {
  const machines = machinesStore.machines
  const pending = machines.filter((m) => m.status === '待確認').length
  const reported = machines.filter((m) => m.status === '待檢查').length
  return [
    { status: '待處理異常', icon: 'warning', count: pending + reported, detail: `待確認 ${pending} 台・待檢查 ${reported} 台` },
    { status: '維修中', icon: 'build', count: machines.filter((m) => m.status === '維修中').length, detail: '暫不提供使用' },
    { status: '可用', icon: 'check_circle', count: machines.filter((m) => m.status === '可用').length, detail: `共 ${machines.length} 台設備` },
    { status: '使用中', icon: 'local_laundry_service', count: machines.filter((m) => m.status === '使用中').length, detail: '目前運轉中' },
  ]
})

// 依狀態算出回報案件數量
const reportCounts = computed(() => {
  return reportStatusDefs.map((def) => ({
    ...def,
    count: reportsStore.reports.filter((r) => r.status === def.status).length,
  }))
})

function goToEquipment() {
  router.push('/supervisor/equipment')
}

function goToReports() {
  router.push('/supervisor/reports')
}

const popularHours = computed(() => stats.value.popularHours.map((h) => {
  const hour = Number(h.hour)
  return { time: `${String(hour).padStart(2, '0')}:00–${String((hour + 1) % 24).padStart(2, '0')}:00`, value: Number(h.cycles) }
}).sort((a, b) => b.value - a.value || a.time.localeCompare(b.time)))
const peakValue = computed(() => Math.max(1, ...popularHours.value.map((h) => h.value)))
const oldestOpenLabel = computed(() => {
  const open = reportsStore.reports.filter((r) => r.status !== '已完成')
  if (!open.length) return '目前沒有未結案案件'
  const oldest = Math.min(...open.map((r) => new Date(typeof r.createdAt === 'string' && !r.createdAt.endsWith('Z') ? `${r.createdAt}Z` : r.createdAt).getTime()))
  const hours = Math.max(0, Math.floor((Date.now() - oldest) / 3600000))
  if (!Number.isFinite(hours)) return '未結案時間暫不可用'
  if (hours < 1) return '最久未結案：未滿 1 小時'
  if (hours < 24) return `最久未結案：${hours} 小時`
  return `最久未結案：${Math.floor(hours / 24)} 天 ${hours % 24} 小時`
})

const usageRates = computed(() => {
  const rows = stats.value.machineUsage.map((m) => ({ code: m.code, cycles: Number(m.cycles) }))
  const max = Math.max(1, ...rows.map((m) => m.cycles))
  return rows.map((m) => ({ ...m, percent: Math.round(m.cycles / max * 100) }))
})
</script>

<template>
  <div class="stats-view">
    <div class="page-head">
      <h1>宿舍統計</h1>
      <p>已指派宿舍・全部洗衣間</p>
      <p v-if="statsError || machinesStore.error || reportsStore.error" role="alert">{{ statsError || machinesStore.error || reportsStore.error }} <button type="button" @click="loadStats(); machinesStore.loadMachines(); reportsStore.loadReports()">重試</button></p>
    </div>

    <div class="stats-block">
      <h2 class="stats-title">設備狀態</h2>
      <div class="stats-grid">
        <button
          v-for="m in machineCounts"
          :key="m.status"
          type="button"
          class="stat-card"
          @click="goToEquipment"
        >
          <span class="stat-icon" :class="statusIconClass(m.status)">
            <span class="material-symbols-outlined">{{ m.icon }}</span>
          </span>
          <span>
            <span class="stat-label">{{ m.status }}</span><br />
            <span class="stat-number">{{ m.count }}</span>
            <span class="stat-label"> 台</span>
            <span class="stat-detail">{{ m.detail }}</span>
          </span>
        </button>
      </div>
    </div>

    <div class="stats-block">
      <h2 class="stats-title">回報案件</h2>
      <p class="section-caption">{{ oldestOpenLabel }}</p>
      <div class="stats-grid reports">
        <button
          v-for="r in reportCounts"
          :key="r.status"
          type="button"
          class="stat-card"
          @click="goToReports"
        >
          <span class="stat-icon" :class="statusIconClass(r.status)">
            <span class="material-symbols-outlined">{{ r.icon }}</span>
          </span>
          <span>
            <span class="stat-label">{{ r.status }}</span><br />
            <span class="stat-number">{{ r.count }}</span>
            <span class="stat-label"> 筆</span>
          </span>
        </button>
      </div>
    </div>

    <div class="stats-block">
      <h2 class="stats-title">使用情形</h2>
      <div class="chart-grid">
        <section class="chart-panel">
          <h3>啟動時段分布</h3>
          <p class="chart-caption">近 7 天・依開始時間統計</p>
          <div v-if="popularHours.length" class="popular-chart">
            <div v-for="h in popularHours" :key="h.time" class="popular-row">
              <span class="popular-time">{{ h.time }}</span>
              <div class="usage-track popular-track" :aria-label="`${h.time} 啟動 ${h.value} 次`">
                <div class="usage-fill" :class="{ busy: h.value === peakValue }" :style="{ width: (h.value / peakValue) * 100 + '%' }"></div>
              </div>
              <strong class="popular-value">{{ h.value }} 次</strong>
            </div>
          </div>
          <p v-else class="empty-chart">近 7 天沒有啟動紀錄</p>
          <p class="chart-note">依啟動次數由多到少排列；時間以系統資料庫時區計算。啟動次數不代表排隊人數。</p>
        </section>

        <section class="chart-panel">
          <h3>機台使用次數</h3>
          <p class="chart-caption">近 7 天・長條相對於使用次數最多的機台</p>
          <div class="usage-list">
            <div v-for="u in usageRates" :key="u.code" class="usage-row">
              <span class="usage-code">{{ u.code }}</span>
              <div class="usage-track">
                <div class="usage-fill" :style="{ width: u.percent + '%' }"></div>
              </div>
              <span class="usage-percent">{{ u.cycles }} 次</span>
            </div>
          </div>
          <p class="chart-note">依近 7 天已記錄的洗衣啟動次數統計。</p>
        </section>
      </div>
    </div>

    <p class="hint">點選數字卡片，可直接查看對應的設備或案件。</p>
  </div>
</template>

<style scoped>
.page-head {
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

.stats-block {
  margin: 0 0 30px;
}

.stats-title {
  font-size: 17px;
  color: var(--navy);
  margin: 0 0 12px;
}

.section-caption {
  margin: -5px 0 12px;
  color: var(--muted);
  font-size: 13px;
}

/* 設備狀態 4 格一排 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

/* 回報案件只有 3 種狀態，改成 3 格一排 */
.stats-grid.reports {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.stat-card {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  box-shadow: var(--shadow);
  padding: 18px;
  display: flex;
  align-items: center;
  gap: 14px;
  text-align: left;
  cursor: pointer;
  color: inherit;
  font: inherit;
}

.stat-card:hover {
  border-color: #9abbd3;
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: var(--sky);
  color: var(--blue);
  display: grid;
  place-items: center;
  flex: none;
}

.stat-icon.available {
  background: #e6f5ef;
  color: var(--green);
}

.stat-icon.running {
  background: #e7f1fb;
  color: #286da7;
}

.stat-icon.pending {
  background: #fff3d8;
  color: var(--yellow);
}

.stat-icon.maintenance {
  background: #fcebec;
  color: var(--red);
}

.stat-icon.done {
  background: #e6f5ef;
  color: var(--green);
}

.stat-label {
  font-size: 13px;
  color: var(--muted);
}

.stat-number {
  font-size: 27px;
  font-weight: 700;
  color: var(--navy);
  line-height: 1.15;
}

.stat-detail {
  display: block;
  margin-top: 4px;
  color: var(--muted);
  font-size: 11px;
}

/* 兩個圖表並排，左邊（熱門時段）比右邊（使用率）寬一點 */
.chart-grid {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 14px;
}

.chart-panel {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  box-shadow: var(--shadow);
  padding: 18px;
}

.chart-panel h3 {
  font-size: 16px;
  color: var(--navy);
  margin: 0;
}

.chart-caption {
  font-size: 12px;
  color: var(--muted);
  margin: 3px 0 17px;
}

.popular-chart {
  display: grid;
  gap: 11px;
}

.popular-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 10px;
}

.popular-value {
  font-size: 12px;
  color: var(--navy);
  text-align: right;
}

.usage-fill.busy {
  background: #56b6d4;
}

.popular-time {
  font-size: 12px;
  color: var(--muted);
}

.empty-chart {
  color: var(--muted);
  font-size: 13px;
  padding: 20px 0;
}

.usage-list {
  display: grid;
  gap: 13px;
}

/* 每一列：機台編號（固定 42px）、進度條（吃剩下空間）、百分比（固定 38px） */
.usage-row {
  display: grid;
  grid-template-columns: 42px 1fr 38px;
  gap: 9px;
  align-items: center;
  font-size: 12px;
}

.usage-code {
  font-weight: 700;
  color: var(--navy);
}

.usage-track {
  height: 9px;
  background: #edf3f7;
  border-radius: 99px;
  overflow: hidden;
}

.usage-fill {
  height: 100%;
  border-radius: 99px;
  background: #72bfd6;
}

.usage-percent {
  text-align: right;
  color: var(--muted);
}

.chart-note {
  font-size: 11px;
  color: var(--muted);
  margin: 12px 0 0;
}

.hint {
  background: var(--sky);
  color: #526c81;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  margin-top: 16px;
}
/* 螢幕寬度小於 700px 時，設備狀態、回報案件都改成 2 格一排 */
@media (max-width: 700px) {
  .stats-grid,
  .stats-grid.reports {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .chart-grid {
    grid-template-columns: 1fr;
  }
}
</style>
