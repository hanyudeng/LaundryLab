<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useMachinesStore } from '../../stores/machines'
import { useReportsStore } from '../../stores/reports'
import http from '../../api/http'

const router = useRouter()
const machinesStore = useMachinesStore()
const reportsStore = useReportsStore()
const stats = ref({ popularHours: [], machineUsage: [] })
const statsError = ref('')
async function loadStats() {
  try {
    const { data } = await http.get('/api/supervisor/stats')
    stats.value = { popularHours: data.hours || [], machineUsage: data.machines || [] }
    statsError.value = ''
  } catch { statsError.value = '無法取得統計資料' }
}
onMounted(() => { machinesStore.loadMachines(); reportsStore.loadReports(); loadStats() })

// 狀態對應的圖示和顏色：待檢查黃色、未處理紅色
const machineStatusDefs = [
  { status: '待檢查', icon: 'warning', color: 'pending' },
  { status: '維修中', icon: 'build', color: 'maintenance' },
  { status: '可用', icon: 'check_circle', color: 'available' },
  { status: '使用中', icon: 'local_laundry_service', color: 'running' },
]
const reportStatusDefs = [
  { status: '未處理', icon: 'warning', color: 'urgent' },
  { status: '處理中', icon: 'schedule', color: 'running' },
  { status: '已完成', icon: 'task_alt', color: 'done' },
]

const machineCounts = computed(() => machineStatusDefs.map((def) => ({
  ...def,
  count: machinesStore.machines.filter((m) => m.status === def.status).length,
})))

const reportCounts = computed(() => reportStatusDefs.map((def) => ({
  ...def,
  count: reportsStore.reports.filter((r) => r.status === def.status).length,
})))

// 點卡片：直接打開已經篩選好這個狀態的設備總覽／回報處理
function openEquipment(status) {
  router.push({ path: '/supervisor/equipment', query: { status } })
}
function openReports(status) {
  router.push({ path: '/supervisor/reports', query: { status } })
}

// ── 啟動時段分布 ──
// 後端的「小時」是國際標準時間（UTC），要換成這台電腦的時間（台灣 +8）才是學生實際來洗的時段
function localHour(utcHour) {
  return new Date(Date.UTC(2026, 0, 1, utcHour)).getHours()
}
const hourly = computed(() => {
  const counts = Array(24).fill(0)
  for (const h of stats.value.popularHours) counts[localHour(Number(h.hour))] += Number(h.cycles)
  return counts
})
const peak = computed(() => Math.max(0, ...hourly.value))
const pad = (h) => String(h % 24).padStart(2, '0')
const hourRange = (h) => `${pad(h)}–${pad(h + 1)} 時`
const totalCycles = computed(() => hourly.value.reduce((a, b) => a + b, 0))

// Y 軸刻度：取整數、最多 5 格，例如最多 7 次 → 0、2、4、6、8
const yStep = computed(() => [1, 2, 5, 10, 20, 50, 100, 200, 500].find((step) => Math.ceil(peak.value / step) <= 4) || 1000)
const yMax = computed(() => Math.max(1, Math.ceil(peak.value / yStep.value)) * yStep.value)
const yTicks = computed(() => Array.from({ length: yMax.value / yStep.value + 1 }, (_, i) => i * yStep.value))
const yPercent = (n) => `${(n / yMax.value) * 100}%`

// 滑鼠移到（手機點到）哪一根柱子，就在上面顯示那個時段的詳細資料
const activeHour = ref(null)
const tipStyle = computed(() => {
  const h = activeHour.value
  if (h <= 2) return { left: '0' }
  if (h >= 21) return { right: '0' }
  return { left: `${((h + 0.5) / 24) * 100}%`, transform: 'translateX(-50%)' }
})


const oldestOpenLabel = computed(() => {
  const open = reportsStore.reports.filter((r) => r.status !== '已完成')
  if (!open.length) return '無未結案件'
  const oldest = Math.min(...open.map((r) => new Date(typeof r.createdAt === 'string' && !r.createdAt.endsWith('Z') ? `${r.createdAt}Z` : r.createdAt).getTime()))
  const hours = Math.max(0, Math.floor((Date.now() - oldest) / 3600000))
  if (!Number.isFinite(hours)) return '暫無資料'
  if (hours < 1) return '最長未結案：不足 1 小時'
  if (hours < 24) return `最長未結案：${hours} 小時`
  return `最長未結案：${Math.floor(hours / 24)} 天 ${hours % 24} 小時`
})

// ── 機台使用次數 ──
// 用機台清單當底：近 7 天沒人用的機台也列出來（0 次），依「宿舍・洗衣間」分組，看得出是哪一間
const usageGroups = computed(() => {
  const cycles = new Map(stats.value.machineUsage.map((m) => [Number(m.id), Number(m.cycles)]))
  const max = Math.max(1, ...cycles.values())
  const groups = new Map()
  for (const m of machinesStore.machines) {
    const key = `${m.dorm}・${m.room}`
    if (!groups.has(key)) groups.set(key, [])
    const n = cycles.get(Number(m.id)) || 0
    groups.get(key).push({ id: m.id, code: m.code, cycles: n, percent: Math.round(n / max * 100) })
  }
  return [...groups].map(([label, machines]) => ({
    label,
    machines: machines.sort((a, b) => b.cycles - a.cycles || a.code.localeCompare(b.code, 'zh-Hant', { numeric: true })),
  }))
})
</script>

<template>
  <div class="stats-view">
    <div class="page-head">
      <h1>宿舍統計</h1>
      <p>已指派宿舍內所有洗衣間</p>
      <p v-if="statsError || machinesStore.error || reportsStore.error" role="alert">{{ statsError || machinesStore.error || reportsStore.error }} <button type="button" @click="loadStats(); machinesStore.loadMachines(); reportsStore.loadReports()">重試</button></p>
    </div>

    <!-- 設備狀態、回報案件各一張卡，左右並排；卡片裡每個狀態一列，點了會打開篩選好的清單 -->
    <div class="summary-grid">
      <section class="summary-card">
        <div class="summary-head">
          <h2>設備狀態</h2>
          <!-- 總台數：只放數字的小標籤，滑鼠移上去會寫「共 21 台」 -->
          <span class="count-tag" :title="`共 ${machinesStore.machines.length} 台`">{{ machinesStore.machines.length }}</span>
        </div>
        <div class="summary-items">
          <button v-for="m in machineCounts" :key="m.status" type="button" class="summary-item" @click="openEquipment(m.status)">
            <span class="stat-icon" :class="m.color">
              <span class="material-symbols-outlined" aria-hidden="true">{{ m.icon }}</span>
            </span>
            <span class="summary-name">{{ m.status }}</span>
            <span class="summary-count"><span class="stat-number">{{ m.count }}</span><span class="stat-label"> 台</span></span>
          </button>
        </div>
      </section>

      <section class="summary-card">
        <div class="summary-head">
          <h2>回報案件</h2>
          <span class="summary-meta">{{ oldestOpenLabel }}</span>
        </div>
        <div class="summary-items">
          <button v-for="r in reportCounts" :key="r.status" type="button" class="summary-item" @click="openReports(r.status)">
            <span class="stat-icon" :class="r.color">
              <span class="material-symbols-outlined" aria-hidden="true">{{ r.icon }}</span>
            </span>
            <span class="summary-name">{{ r.status }}</span>
            <span class="summary-count"><span class="stat-number">{{ r.count }}</span><span class="stat-label"> 筆</span></span>
          </button>
        </div>
      </section>
    </div>

    <div class="stats-block">
      <h2 class="stats-title">使用情形</h2>
      <div class="chart-grid">
        <section class="chart-panel">
          <h3>啟動時段分布</h3>
          <p class="chart-caption">近 7 天累計</p>
          <div v-if="peak" class="hour-chart">
            <div class="y-title">使用次數</div>
            <!-- Y 軸刻度 -->
            <div class="y-ticks" aria-hidden="true">
              <span v-for="t in yTicks" :key="t" :style="{ bottom: yPercent(t) }">{{ t }}</span>
            </div>
            <!-- 圖表本體：淡淡的橫格線 + 24 根柱子（每小時一根），有次數的柱子上面直接寫數字 -->
            <div class="plot" @mouseleave="activeHour = null">
              <div v-for="t in yTicks" :key="t" class="grid-line" :style="{ bottom: yPercent(t) }"></div>
              <div class="bars">
                <button
                  v-for="(n, h) in hourly"
                  :key="h"
                  type="button"
                  class="hour-col"
                  :class="{ active: activeHour === h }"
                  :aria-label="`${hourRange(h)} 使用次數 ${n}`"
                  @mouseenter="activeHour = h"
                  @focus="activeHour = h"
                  @click="activeHour = h"
                >
                  <span v-if="n" class="bar-value" :style="{ bottom: `calc(${yPercent(n)} + 2px)` }">{{ n }}</span>
                  <span class="hour-bar" :style="{ height: yPercent(n) }"></span>
                </button>
              </div>
              <div v-if="activeHour !== null" class="chart-tip" :style="tipStyle" role="status">
                <strong>{{ hourRange(activeHour) }}</strong>
                <span>使用次數：{{ hourly[activeHour] }}</span>
                <span>佔近 7 天的 {{ Math.round((hourly[activeHour] / totalCycles) * 100) }}%</span>
              </div>
            </div>
            <!-- X 軸刻度：每 3 小時標一次 -->
            <div class="x-ticks" aria-hidden="true">
              <span v-for="h in 24" :key="h">{{ (h - 1) % 3 === 0 ? `${h - 1}時` : '' }}</span>
            </div>
            <div class="x-title">使用時段</div>
          </div>
          <p v-else class="empty-chart">近 7 天沒有啟動紀錄</p>
          <p class="chart-note">本圖統計機台使用次數，非候補人數；點選可查看詳情。</p>
        </section>

        <section class="chart-panel">
          <h3>機台使用次數</h3>
          <p class="chart-caption">近 7 天統計・依洗衣間分組</p>
          <!-- 每間洗衣間一個區塊，寬螢幕上並排，機台多時不會變成一長條 -->
          <div class="usage-groups">
          <div v-for="g in usageGroups" :key="g.label" class="usage-group">
            <div class="usage-room">{{ g.label }}</div>
            <div class="usage-list">
              <div v-for="u in g.machines" :key="u.id" class="usage-row" :class="{ idle: u.cycles === 0 }">
                <span class="usage-code">{{ u.code }}</span>
                <div class="usage-track">
                  <div class="usage-fill" :style="{ width: u.percent + '%' }"></div>
                </div>
                <span class="usage-percent">{{ u.cycles }} 次</span>
              </div>
            </div>
          </div>
          </div>
          <p class="chart-note">近 7 天無使用紀錄，建議確認設備是否異常。</p>
        </section>
      </div>
    </div>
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

/* 設備狀態和回報案件左右並排，一樣寬 */
.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 30px;
}

.summary-card {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  box-shadow: var(--shadow);
  padding: 16px 18px;
}

/* 卡片標題，旁邊放總台數／最長未結案 */
.summary-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin-bottom: 12px; }
.summary-head h2 { margin: 0; font-size: 16px; color: var(--navy); }
.summary-meta { font-size: 13px; color: var(--muted); }
.count-tag {
  align-self: center;
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--sky);
  color: var(--navy);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* 卡片裡每個狀態一列：左邊圖示＋狀態，右邊數字靠右對齊，列之間用細線隔開 */
.summary-items { display: grid; }
.summary-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 7px 10px;
  border: 0;
  background: transparent;
  text-align: left;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.summary-item + .summary-item { border-top: 1px solid #eef3f7; }
.summary-item:hover { background: #f3f8fc; }
.summary-name { flex: 1; min-width: 0; font-size: 14px; color: var(--text); }
.summary-count { white-space: nowrap; }

/* 狀態圖示：小一點的方塊 */
.stat-icon {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--sky);
  color: var(--blue);
  display: grid;
  place-items: center;
  flex: none;
}
.stat-icon .material-symbols-outlined { font-size: 17px; }

.stat-icon.available { background: #e6f5ef; color: var(--green); }
.stat-icon.running { background: #e7f1fb; color: #286da7; }
.stat-icon.pending { background: #fff3d8; color: var(--yellow); }
.stat-icon.maintenance { background: #fcebec; color: var(--red); }
.stat-icon.done { background: #e6f5ef; color: var(--green); }
/* 未處理的回報：紅色，提醒要先處理 */
.stat-icon.urgent { background: #fcebec; color: var(--red); }

.stat-label { font-size: 13px; color: var(--muted); white-space: nowrap; }
.stat-number { font-size: 20px; font-weight: 700; color: var(--navy); line-height: 1.2; font-variant-numeric: tabular-nums; }

/* 兩個圖表上下排，各自用整排的寬度 */
.chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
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

/* 柱狀圖：左邊一欄放 Y 軸刻度，右邊放圖；最上面是 Y 軸名稱，最下面是 X 軸刻度和名稱 */
.hour-chart {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  grid-template-areas:
    'ytitle ytitle'
    'yticks plot'
    '. xticks'
    '. xtitle';
}
.y-title { grid-area: ytitle; margin-bottom: 8px; font-size: 12px; font-weight: 600; color: var(--muted); }
.y-ticks { grid-area: yticks; position: relative; }
.y-ticks span {
  position: absolute;
  right: 6px;
  transform: translateY(50%);
  font-size: 11px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

/* 圖的本體：左邊和下面兩條是軸線 */
.plot {
  grid-area: plot;
  position: relative;
  height: 170px;
  border-left: 1px solid #b9c9d6;
  border-bottom: 1px solid #b9c9d6;
}
.grid-line { position: absolute; left: 0; right: 0; border-top: 1px dashed #e3ebf1; }
.bars {
  position: absolute;
  inset: 0 2px;
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: 3px;
}
.hour-col {
  position: relative;
  height: 100%;
  display: flex;
  align-items: flex-end;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  font: inherit;
}
.hour-bar { width: 100%; border-radius: 3px 3px 0 0; background: #8ccbe0; }
.hour-col.active .hour-bar, .hour-col:focus-visible .hour-bar { background: #2f8fba; }
.hour-col:focus-visible { outline: 2px solid var(--blue); outline-offset: 1px; }
.bar-value {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  font-weight: 600;
  color: var(--navy);
  font-variant-numeric: tabular-nums;
}

/* 滑鼠移上去的提示框 */
.chart-tip {
  position: absolute;
  top: 4px;
  z-index: 2;
  display: grid;
  gap: 1px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--navy);
  color: #fff;
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(20, 50, 80, 0.18);
}

/* X 軸刻度和名稱，對齊上面 24 根柱子 */
.x-ticks {
  grid-area: xticks;
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: 3px;
  padding: 0 2px;
  margin-top: 5px;
  font-size: 11px;
  color: var(--muted);
}
.x-ticks span { white-space: nowrap; }
.x-title { grid-area: xtitle; margin-top: 6px; text-align: center; font-size: 12px; font-weight: 600; color: var(--muted); }

.empty-chart {
  color: var(--muted);
  font-size: 13px;
  padding: 20px 0;
}

/* 機台使用次數：每間洗衣間一個區塊，放得下就並排（一個至少 300px 寬） */
.usage-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 18px 32px;
}
.usage-room { margin-bottom: 8px; font-size: 12px; font-weight: 600; color: var(--muted); }

.usage-list {
  display: grid;
  gap: 10px;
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

/* 7 天都沒人用：次數用黃色提醒 */
.usage-row.idle .usage-percent { color: var(--yellow); font-weight: 600; }

.chart-note {
  font-size: 11px;
  color: var(--muted);
  margin: 12px 0 0;
}

/* 螢幕寬度小於 700px 時，設備狀態、回報案件都改成 2 格一排 */
@media (max-width: 700px) {
  .summary-grid { grid-template-columns: minmax(0, 1fr); }

  .chart-grid {
    grid-template-columns: 1fr;
  }
}
</style>
