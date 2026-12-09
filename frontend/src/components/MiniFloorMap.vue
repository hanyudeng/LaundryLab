<script setup>
import { computed } from 'vue'
import washerWave from '../assets/washer-wave.png'
import { GRID_COLS, assignCells, cellKey, rowsToDraw } from '../utils/floorGrid'

// 手機「查看位置圖」抽屜用的小平面圖：只看機台在哪一格，不能點、不顯示狀態。
// 樣子跟管理員新增機台時選位置的小平面圖一樣，格子也用同一套規則分配，位置一定一致。
const props = defineProps({
  machines: { type: Array, default: () => [] }, // 這個洗衣間的機台 { id, code, layoutX, layoutY }
  entranceSide: { type: String, default: 'RIGHT' },
  label: { type: String, default: '洗衣間位置圖' },
})

const cells = computed(() => {
  const assigned = assignCells(props.machines)
  const byCell = new Map(props.machines.map((m) => {
    const cell = assigned.get(m.id)
    return [cellKey(cell.col, cell.row), m]
  }))
  const rows = rowsToDraw(assigned.values())
  const list = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const key = cellKey(col, row)
      list.push({ key, machine: byCell.get(key), row: row + 1, col: col + 1 })
    }
  }
  return list
})
</script>

<template>
  <div class="mini-plan" role="group" :aria-label="label">
    <div class="windows" aria-hidden="true"><span>窗戶</span><span>窗戶</span></div>
    <div class="entrance" :class="entranceSide.toLowerCase()" aria-hidden="true"><span>入口</span></div>
    <div class="cells" :style="{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))` }">
      <div
        v-for="cell in cells"
        :key="cell.key"
        class="cell"
        :class="{ occupied: cell.machine }"
        :aria-label="cell.machine ? `第 ${cell.row} 排第 ${cell.col} 格，${cell.machine.code}` : undefined"
        :aria-hidden="cell.machine ? undefined : 'true'"
      >
        <template v-if="cell.machine">
          <img :src="washerWave" alt="" aria-hidden="true" />
          <span class="cell-code">{{ cell.machine.code }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 外框、窗戶、入口跟新增機台時的小平面圖一樣 */
.mini-plan {
  --cell-h: 56px;
  --cell-gap: 8px;
  --pad-top: 30px;
  position: relative;
  border: 3px solid #9eb9c8;
  border-radius: 14px;
  background: #f7fbfd;
  padding: var(--pad-top) 24px 24px;
}
.windows { position: absolute; top: -3px; left: 12%; right: 20%; display: flex; justify-content: space-between; pointer-events: none; }
.windows span { width: 56px; text-align: center; background: #e8f7fb; border: 2px solid #84bfcf; border-top: 0; border-radius: 0 0 7px 7px; color: #366277; font-size: 11px; padding: 2px; }
.entrance { position: absolute; z-index: 1; background: #f7fbfd; color: #345c70; font-weight: 700; font-size: 11px; text-align: center; }
/* 左右兩側的入口固定在第 1、2 排中間，跟平面圖一致 */
.entrance.right, .entrance.left { top: calc(var(--pad-top) + var(--cell-h) + var(--cell-gap) / 2); transform: translateY(-50%); height: 44px; writing-mode: vertical-rl; padding: 4px 0; }
.entrance.right { right: -3px; border-left: 3px solid #7ea5b8; }
.entrance.left { left: -3px; border-right: 3px solid #7ea5b8; }
.entrance.top { top: -3px; left: 42%; width: 50px; border-bottom: 3px solid #7ea5b8; padding: 2px; }
.entrance.bottom { bottom: -3px; left: 42%; width: 50px; border-top: 3px solid #7ea5b8; padding: 2px; }

/* 空格只畫很淡的虛線，看得出格子的排列；有機台的格子是白底卡片 */
.cells { display: grid; gap: var(--cell-gap); }
.cell {
  height: var(--cell-h);
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1.5px dashed #cfdde6;
  border-radius: 10px;
  color: var(--navy);
  padding: 6px;
}
.cell.occupied { border: 1px solid var(--line); background: #fff; box-shadow: var(--shadow); }
.cell img { width: 26px; height: 26px; object-fit: contain; flex: none; }
.cell-code { font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
