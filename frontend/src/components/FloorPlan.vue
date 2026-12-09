<script setup>
import { computed } from 'vue'
import MachineCard from './MachineCard.vue'
import { assignCells, columnPercent, rowsToDraw } from '../utils/floorGrid'

const props = defineProps({
  machines: { type: Array, required: true },
  entranceSide: { type: String, default: 'RIGHT' },
  activeStatus: { type: String, default: '全部' },
  searchText: { type: String, default: '' },
  showSignal: { type: Boolean, default: true },
  linkReports: { type: Boolean, default: false },
  // 學生用：卡片比較窄、每排比較矮；機台的格子位置完全一樣
  compact: { type: Boolean, default: false },
})

// 每一排固定高度，排數規則跟管理員編輯時的小平面圖一樣，高度跟著排數撐開
// 學生的精簡卡片比較矮，每排也跟著矮一點，平面圖才不會顯得空
const rowHeight = computed(() => (props.compact ? 150 : 190))
const PAD_TOP = 46
const PAD_BOTTOM = 14

const cells = computed(() => assignCells(props.machines))
const rowCount = computed(() => rowsToDraw(cells.value.values()))

const placed = computed(() => [...props.machines].sort((a, b) => a.id - b.id).map((machine) => {
  const cell = cells.value.get(machine.id)
  return {
    ...machine,
    left: columnPercent(cell.col),
    top: PAD_TOP + (cell.row + 0.5) * rowHeight.value,
    muted: (props.activeStatus !== '全部' && props.activeStatus !== machine.status)
      || !machine.code.toLowerCase().includes(props.searchText.trim().toLowerCase()),
  }
}))

const planHeight = computed(() => `${PAD_TOP + rowCount.value * rowHeight.value + PAD_BOTTOM}px`)

// 左右兩側的入口固定在第 1、2 排中間，加排時不會跟著往下移
const entranceStyle = computed(() => (['LEFT', 'RIGHT'].includes(props.entranceSide)
  ? { top: `${PAD_TOP + rowHeight.value}px`, transform: 'translateY(-50%)' }
  : {}))
</script>

<template>
  <div class="plan-scroll" role="region" tabindex="0" aria-label="洗衣間平面圖，左右滑動查看所有機台">
    <div class="floor-plan" :class="{ compact }" :style="{ height: planHeight }" role="group" aria-label="洗衣間機台位置圖">
      <div class="windows"><span>窗戶</span><span>窗戶</span></div>
      <div class="entrance" :class="entranceSide.toLowerCase()" :style="entranceStyle"><span>入口</span></div>
      <div v-for="machine in placed" v-show="!machine.muted" :key="machine.id" class="machine-slot"
        :style="{ left: machine.left + '%', top: machine.top + 'px' }">
        <MachineCard :machine="machine" :show-signal="showSignal" :link-reports="linkReports" :compact="compact">
          <template #action><slot name="action" :machine="machine" /></template>
        </MachineCard>
      </div>
    </div>
  </div>
</template>

<style scoped>
.plan-scroll { width: 100%; min-width: 0; max-width: 100%; overflow-x: auto; overflow-y: hidden; padding-bottom: 8px; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain; }
.plan-scroll:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
.floor-plan { position: relative; min-width: 980px; border: 3px solid #9eb9c8; border-radius: 18px; background: #f7fbfd; box-shadow: var(--shadow); }
.windows { position: absolute; top: -3px; left: 12%; right: 20%; display: flex; justify-content: space-between; pointer-events: none; }
.windows span { width: 145px; text-align: center; background: #e8f7fb; border: 2px solid #84bfcf; border-top: 0; border-radius: 0 0 9px 9px; color: #366277; font-size: 13px; padding: 4px; }
.entrance { position: absolute; z-index: 2; background: #f7fbfd; color: #345c70; font-weight: 700; font-size: 14px; text-align: center; }
.entrance.right { right: -3px; top: 43%; height: 70px; border-left: 3px solid #7ea5b8; writing-mode: vertical-rl; padding: 8px 0; }
.entrance.left { left: -3px; top: 43%; height: 70px; border-right: 3px solid #7ea5b8; writing-mode: vertical-rl; padding: 8px 0; }
.entrance.top { top: -3px; left: 43%; width: 90px; border-bottom: 3px solid #7ea5b8; padding: 5px; }
.entrance.bottom { bottom: -3px; left: 43%; width: 90px; border-top: 3px solid #7ea5b8; padding: 5px; }
.machine-slot { position: absolute; transform: translate(-50%, -50%); z-index: 1; width: 270px; }
.floor-plan.compact .machine-slot { width: 255px; }
</style>
