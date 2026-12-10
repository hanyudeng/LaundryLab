<script setup>
import { computed } from 'vue'
import washerWave from '../assets/washer-wave.png'
import washerOrangeEmpty from '../assets/washer-orange-empty.png'
import washerBlueHamster from '../assets/washer-blue-hamster.png'
import hamsterRunning from '../assets/hamster-running.png'
import { signalTime } from '../utils/signalTime'
const props = defineProps({
  showSignal: { type: Boolean, default: true },
  // 學生平面圖用的精簡卡片：比較窄，剩餘時間放在標籤下面，每張一樣高
  compact: { type: Boolean, default: false },
  // 舍監頁面才打開：顯示「待結案」，而且「待檢查」「待結案」可以點過去回報處理，只看這台的回報。
  // 學生頁面不打開，學生看到「維修中」就知道不能用，不需要知道回報有沒有結案
  linkReports: { type: Boolean, default: false },
  machine: {
    type: Object,
    required: true,
  },
})

// 回報處理用「宿舍・洗衣間・編號」認出是哪一台（不同宿舍可能有一樣的編號）
const reportLink = computed(() => (props.linkReports && props.machine.hasOpenReport
  ? { path: '/supervisor/reports', query: { machine: `${props.machine.dorm}・${props.machine.room}・${props.machine.code}` } }
  : null))
// 舍監才會看到第二個標籤「待結案」（維修中又有回報沒結案時）
const showPendingTag = computed(() => !!reportLink.value && props.machine.status !== '待檢查')

// 狀態對應的 badge 顏色 class
const statusClassMap = {
  可用: 'available',
  使用中: 'running',
  維修中: 'maintenance',
  待檢查: 'reported',
}
</script>

<template>
  <article class="machine-card" :class="{ compact, 'two-tags': showPendingTag }">
    <div class="washer" :class="{ spinning: machine.status === '使用中' }">
      <template v-if="machine.status === '使用中'">
        <img :src="washerOrangeEmpty" alt="" aria-hidden="true" />
        <img class="drum" :src="washerOrangeEmpty" alt="" aria-hidden="true" />
        <img class="hamster" :src="hamsterRunning" alt="" aria-hidden="true" />
      </template>
      <img v-else :src="machine.status === '可用' ? washerBlueHamster : washerWave" alt="" aria-hidden="true" />
    </div>
    <div class="machine-info">
      <!-- 只有一個標籤：放在編號旁邊；兩個標籤（舍監的維修中＋待結案）：編號一行、兩個標籤並排放下一行 -->
      <div class="code">{{ machine.code }}</div>
      <div class="badge-row">
        <RouterLink v-if="reportLink && machine.status === '待檢查'" :to="reportLink" class="badge reported is-link" title="查看這台的回報">待檢查</RouterLink>
        <span v-else class="badge" :class="statusClassMap[machine.status]">{{ machine.status }}</span>
        <!-- 只給舍監看：維修中會蓋過待檢查，所以另外標「待結案」，提醒修好後還要去回報處理結案 -->
        <RouterLink v-if="showPendingTag" :to="reportLink" class="badge reported is-link" title="查看這台還沒結案的回報">待結案</RouterLink>
      </div>
      <!-- 剩餘時間放在編號、標籤下面；這兩行加起來比洗衣機圖矮，所以使用中的卡片不會比別張高 -->
      <div v-if="machine.detail" class="countdown inline">{{ machine.detail }}</div>
    </div>
    <div class="action">
      <!-- 插槽：外面套用這個元件時可以塞自己的按鈕進來（鈴鐺或維修切換），這個元件本身不管塞什麼 -->
      <slot name="action"></slot>
    </div>
    <div v-if="showSignal" class="sub">
      <!-- 有訊號：「最後訊號：2026/12/06 12:16」一行；從沒收過訊號：只寫「尚無訊號」 -->
      <template v-if="showSignal">
        <span v-if="machine.signal" class="signal">最後訊號：<time class="signal-time">{{ signalTime(machine.signal) }}</time></span>
        <span v-else class="signal">尚無訊號</span>
      </template>
    </div>
  </article>
</template>

<style scoped>
/* 整張卡片，分成「圖示／文字資訊／插槽」三欄 */
.machine-card {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 12px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 18px;
  box-shadow: var(--shadow);
  min-height: 132px;
}

/* 左邊洗衣機圖示那一欄 */
.washer {
  display: grid;
  place-items: center;
  position: relative;
  width: 76px;
  height: 76px;
  color: var(--navy);
}

.washer img {
  display: block;
  width: 76px;
  height: 76px;
  object-fit: contain;
}

/* 只讓門內的圖層旋轉，機身和門框維持固定。 */
.washer .drum {
  position: absolute;
  clip-path: circle(17% at 47% 57%);
  transform-origin: 47% 57%;
  animation: drum-spin 3s linear infinite;
}

.washer .hamster {
  position: absolute;
  width: 27px;
  height: auto;
  left: 25px;
  top: 39px;
  transform-origin: 50% 75%;
  animation: hamster-run 0.35s ease-in-out infinite alternate;
}

@keyframes drum-spin {
  to { transform: rotate(360deg); }
}

@keyframes hamster-run {
  from { transform: translate(-1px, 1px) rotate(-3deg); }
  to { transform: translate(1px, -1px) rotate(3deg); }
}

@media (prefers-reduced-motion: reduce) {
  .washer .drum, .washer .hamster { animation: none; }
}

/* 中間文字資訊那一欄：編號和標籤同一行，剩餘時間（學生精簡卡片）放下一行 */
.machine-info {
  min-width: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  align-content: center;
  column-gap: 6px;
}

/* 兩個標籤放不下編號旁邊：編號自己一行，標籤並排放下一行 */
.machine-card.two-tags .machine-info { grid-template-columns: 1fr; }
.machine-card.two-tags .badge-row { margin-top: 4px; }

/* 狀態標籤：兩個時並排，不換行 */
.badge-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 編號和標籤上下排時，編號往右推 8px，跟下面標籤裡的第一個字對齊（標籤左右留白也是 8px） */
.machine-card.two-tags .code { padding-left: 8px; }

/* 機台編號文字，像 A01：字小一點、不要太粗，看起來比較精緻；數字寬度一致比較整齊 */
.code {
  font-size: 21px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 0.02em;
  color: var(--navy);
  font-variant-numeric: tabular-nums;
}

/* 狀態 badge 的基本樣式，顏色預設是藍色 */
/* 左右留白收窄一點，兩個標籤並排才放得下 */
.badge {
  font-size: 14px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--sky);
  color: var(--blue);
  white-space: nowrap;
}

/* 可以點的標籤（舍監頁面的待檢查、待結案） */
.badge.is-link { text-decoration: none; cursor: pointer; }
.badge.is-link:hover, .badge.is-link:focus-visible { text-decoration: underline; }

/* 以下四個是依照狀態覆蓋掉 badge 的顏色 */
.badge.available {
  background: #dcefff;
  color: #17365d;
}

.badge.running {
  background: #fff0dc;
  color: #a84b00;
}

.badge.pending {
  background: #fff3d8;
  color: var(--yellow);
}

.badge.maintenance {
  background: #fcebec;
  color: var(--red);
}

.badge.reported {
  background: #fff0e8;
  color: #ac4d22;
}

/* 底下那行最後訊號（舍監才有）；每張卡片都有這一行，所以高度一樣 */
.sub {
  font-size: 15px;
  color: var(--muted);
  grid-column: 1 / -1;
  display: grid;
  gap: 2px;
}

.countdown { font-weight: 600; color: var(--navy); }
.countdown.inline { grid-column: 1 / -1; margin-top: 4px; font-size: 15px; white-space: nowrap; }

/* 學生平面圖的精簡卡片：卡片窄一點、留白小一點 */
.machine-card.compact { min-height: 120px; padding: 16px; }

.signal { white-space: nowrap; }
.signal-time { font-variant-numeric: tabular-nums; }

/* 右邊插槽區域，固定寬度對齊格線，裡面放什麼由外面決定 */
.action {
  display: grid;
  place-items: center;
}
</style>
