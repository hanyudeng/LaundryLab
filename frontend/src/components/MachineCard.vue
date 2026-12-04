<script setup>
import washerWave from '../assets/washer-wave.png'
import { signalTime } from '../utils/signalTime'
defineProps({
  showSignal: { type: Boolean, default: true },
  machine: {
    type: Object,
    required: true,
  },
})

// 狀態對應的 badge 顏色 class
const statusClassMap = {
  可用: 'available',
  使用中: 'running',
  維修中: 'maintenance',
  待檢查: 'reported',
}
</script>

<template>
  <article class="machine-card">
    <div class="washer">
      <img :src="washerWave" alt="" aria-hidden="true" />
    </div>
    <div class="machine-info">
      <div class="machine-line">
        <span class="code">{{ machine.code }}</span>
        <span class="badge" :class="statusClassMap[machine.status]">{{ machine.status }}</span>
        <span v-if="machine.hasOpenReport && machine.status !== '待檢查'" class="badge reported">問題待處理</span>
      </div>
    </div>
    <div class="action">
      <!-- 插槽：外面套用這個元件時可以塞自己的按鈕進來（鈴鐺或維修切換），這個元件本身不管塞什麼 -->
      <slot name="action"></slot>
    </div>
    <div v-if="machine.detail || showSignal" class="sub"><span v-if="machine.detail" class="countdown">{{ machine.detail }}</span><template v-if="showSignal"><span>最後訊號</span><time class="signal-time">{{ signalTime(machine.signal) }}</time></template></div>
  </article>
</template>

<style scoped>
/* 整張卡片，分成「圖示／文字資訊／插槽」三欄 */
.machine-card {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 16px;
  box-shadow: var(--shadow);
  min-height: 112px;
}

/* 左邊洗衣機圖示那一欄 */
.washer {
  display: grid;
  place-items: center;
  color: var(--navy);
}

.washer img {
  display: block;
  width: 64px;
  height: 64px;
  object-fit: contain;
}

/* 中間文字資訊那一欄 */
.machine-info {
  min-width: 0;
}

/* 機台編號跟狀態 badge 同一行 */
.machine-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 機台編號文字，像 A01 */
.code {
  font-size: 19px;
  font-weight: 700;
  color: var(--navy);
}

/* 狀態 badge 的基本樣式，顏色預設是藍色 */
.badge {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--sky);
  color: var(--blue);
}

/* 以下四個是依照狀態覆蓋掉 badge 的顏色 */
.badge.available {
  background: #e6f5ef;
  color: var(--green);
}

.badge.running {
  background: #e7f1fb;
  color: #286da7;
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

/* 底下那行說明文字（剩餘時間／最後訊號之類的） */
.sub {
  font-size: 13px;
  color: var(--muted);
  grid-column: 1 / -1;
  display: grid;
  gap: 2px;
}

.countdown { font-weight: 600; color: var(--navy); }

.signal-time {
  display: block;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

/* 右邊插槽區域，固定寬度對齊格線，裡面放什麼由外面決定 */
.action {
  display: grid;
  place-items: center;
}
</style>
