<script setup>
import { computed, ref, watch } from 'vue'
import washerWave from '../assets/washer-wave.png'
import { GRID_COLS, MAX_ROWS, MIN_ROWS, assignCells, cellKey, cellPosition, nearestCell } from '../utils/floorGrid'

const props = defineProps({
  machines: { type: Array, default: () => [] }, // 這個洗衣間的所有機台 { id, code, layoutX, layoutY, isActive }
  currentMachineId: { type: [Number, String], default: null }, // 編輯中的機台，自己原本那格不算被佔用
  currentLabel: { type: String, default: '' }, // 選到的格子上要顯示的機台編號
  entranceSide: { type: String, default: 'RIGHT' },
  modelValue: { type: Object, default: null }, // { x, y } 或 null
})
const emit = defineEmits(['update:modelValue'])

// 平面圖只畫啟用中的機台，所以格子分配也只看啟用中的；
// 停用但有存位置的機台另外標示，避免新機台放到它回來時會撞在一起的格子。
const occupied = computed(() => {
  const active = props.machines.filter((m) => m.isActive)
  const cells = assignCells(active)
  const map = new Map()
  active.forEach((m) => {
    if (m.id === props.currentMachineId) return
    const cell = cells.get(m.id)
    map.set(cellKey(cell.col, cell.row), { code: m.code, inactive: false, row: cell.row })
  })
  props.machines
    .filter((m) => !m.isActive && m.id !== props.currentMachineId && m.layoutX != null && m.layoutY != null)
    .forEach((m) => {
      const cell = nearestCell(m.layoutX, m.layoutY)
      const key = cellKey(cell.col, cell.row)
      if (!map.has(key)) map.set(key, { code: m.code, inactive: true, row: cell.row })
    })
  return map
})

const selectedRow = computed(() => (props.modelValue ? nearestCell(props.modelValue.x, props.modelValue.y).row : -1))

// 排數規則跟學生端平面圖一樣：至少 2 排，畫到最下面有機台（或目前選的格子）的那一排。
// 「擴充洗衣間空間」只是先多開一排空格，沒放機台的話關掉視窗就不會留下來。
const addedRows = ref(0)
watch(() => props.machines, () => { addedRows.value = 0 })

const usedRows = computed(() => Math.max(
  MIN_ROWS,
  selectedRow.value + 1,
  ...[...occupied.value.values()].filter((h) => !h.inactive).map((h) => h.row + 1),
))
const rowCount = computed(() => Math.min(MAX_ROWS, Math.max(usedRows.value, addedRows.value)))

function addRow() {
  addedRows.value = rowCount.value + 1
}

const cells = computed(() => {
  const list = []
  for (let row = 0; row < rowCount.value; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const key = cellKey(col, row)
      const pos = cellPosition(col, row)
      const holder = occupied.value.get(key)
      const selected = !holder && props.modelValue?.x === pos.x && props.modelValue?.y === pos.y
      list.push({ key, pos, holder, selected, row: row + 1, col: col + 1 })
    }
  }
  return list
})

const isFull = computed(() => [...occupied.value.values()].filter((h) => h.row < MAX_ROWS).length >= GRID_COLS * MAX_ROWS)

function cellLabel(cell) {
  if (cell.holder) return `第 ${cell.row} 排第 ${cell.col} 格，${cell.holder.code}${cell.holder.inactive ? '（已停用）' : ''}`
  return `第 ${cell.row} 排第 ${cell.col} 格，${cell.selected ? '已選擇' : '空位'}`
}
</script>

<template>
  <div class="grid-picker">
    <div class="mini-plan" role="group" aria-label="洗衣間平面圖，點選空格決定機台位置">
      <div class="windows" aria-hidden="true"><span>窗戶</span><span>窗戶</span></div>
      <div class="entrance" :class="entranceSide.toLowerCase()" aria-hidden="true"><span>入口</span></div>
      <div class="cells" :style="{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))` }">
        <button
          v-for="cell in cells"
          :key="cell.key"
          type="button"
          class="cell"
          :class="{ occupied: cell.holder, inactive: cell.holder?.inactive, selected: cell.selected }"
          :disabled="!!cell.holder"
          :aria-pressed="cell.selected"
          :aria-label="cellLabel(cell)"
          @click="emit('update:modelValue', cell.pos)"
        >
          <template v-if="cell.holder || cell.selected">
            <img :src="washerWave" alt="" aria-hidden="true" />
            <span class="cell-text">
              <span class="cell-code">{{ cell.holder ? cell.holder.code : (currentLabel || '新機台') }}</span>
              <span v-if="cell.holder?.inactive" class="cell-note">已停用</span>
            </span>
          </template>
          <span v-else class="material-symbols-outlined cell-plus" aria-hidden="true">add</span>
        </button>
      </div>
    </div>
    <button v-if="rowCount < MAX_ROWS" type="button" class="add-row" @click="addRow">
      <span class="material-symbols-outlined" aria-hidden="true">add</span>擴充洗衣間空間
    </button>
    <p v-if="isFull" class="grid-hint warn">這個洗衣間的格子已經放滿了（最多 {{ GRID_COLS * MAX_ROWS }} 台）</p>
  </div>
</template>

<style scoped>
.grid-picker { display: grid; gap: 8px; }

/* 外框、窗戶、入口沿用平面圖的樣子，縮小放進對話框 */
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
/* 左右兩側的入口固定在第 1、2 排中間，跟學生端平面圖一致 */
.entrance.right, .entrance.left { top: calc(var(--pad-top) + var(--cell-h) + var(--cell-gap) / 2); transform: translateY(-50%); height: 44px; writing-mode: vertical-rl; padding: 4px 0; }
.entrance.right { right: -3px; border-left: 3px solid #7ea5b8; }
.entrance.left { left: -3px; border-right: 3px solid #7ea5b8; }
.entrance.top { top: -3px; left: 42%; width: 50px; border-bottom: 3px solid #7ea5b8; padding: 2px; }
.entrance.bottom { bottom: -3px; left: 42%; width: 50px; border-top: 3px solid #7ea5b8; padding: 2px; }

.cells { display: grid; gap: var(--cell-gap); }
.cell {
  height: var(--cell-h);
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1.5px dashed #9eb9c8;
  border-radius: 10px;
  background: transparent;
  color: var(--navy);
  padding: 6px;
  font: inherit;
  cursor: pointer;
}
.cell:hover:not(:disabled) { background: #e8f3f9; }
.cell:focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
.cell img { width: 26px; height: 26px; object-fit: contain; flex: none; }
.cell-text { display: grid; min-width: 0; text-align: left; }
.cell-code { font-size: 13px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cell-note { font-size: 10px; font-weight: 600; color: var(--muted); }
.cell-plus { font-size: 20px; color: #7ea5b8; }

.cell.occupied {
  border: 1px solid var(--line);
  background: #fff;
  box-shadow: var(--shadow);
  cursor: default;
}
.cell.inactive { background: #eef2f5; box-shadow: none; color: var(--muted); }
.cell.inactive img { opacity: 0.45; }
.cell.selected {
  border: 2px solid var(--navy);
  background: #dceefa;
}

.add-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 40px;
  border: 1px dashed #9eb9c8;
  border-radius: 10px;
  background: #fff;
  color: var(--navy);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.add-row:hover { background: #e8f3f9; }
.add-row .material-symbols-outlined { font-size: 18px; }

.grid-hint { font-size: 12px; color: var(--muted); margin: 0; }
.grid-hint.warn { color: var(--red); font-weight: 600; }
</style>
