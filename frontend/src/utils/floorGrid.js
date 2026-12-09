// 洗衣間平面圖切成固定 3 欄的格子，一台機台佔一格；預設 2 排，最多加到 4 排。
// 存進後端的 layout_x / layout_y 是格子中心的座標，後端限制必須在 10–90 之間。
export const GRID_COLS = 3
export const MIN_ROWS = 2
export const MAX_ROWS = 4
const COL_X = [18, 50, 82]
const ROW_Y = [15, 40, 65, 90]

export const cellKey = (col, row) => `${row}-${col}`

export function cellPosition(col, row) {
  return { x: COL_X[col], y: ROW_Y[row] }
}

export function columnPercent(col) {
  return COL_X[col]
}

function nearestIndex(values, value) {
  return values.reduce((best, v, i) => (Math.abs(v - value) < Math.abs(values[best] - value) ? i : best), 0)
}

export function nearestCell(x, y) {
  return { col: nearestIndex(COL_X, x), row: nearestIndex(ROW_Y, y) }
}

// 要畫幾排：至少 MIN_ROWS 排，畫到最下面有機台的那一排為止。
// 只有最下面的空排會拿掉，夾在中間或上面的空排會保留。
export function rowsToDraw(cells) {
  return Math.max(MIN_ROWS, ...[...cells].map((cell) => cell.row + 1))
}

// 幫一個洗衣間的機台分配格子，回傳 Map<機台 id, { col, row }>。
// 有存座標的機台先佔最接近的格子；沒存座標的照編號順序一排三台排，
// 自己的順位被佔走（或兩台搶同一格）就遞補到第一個空格。
export function assignCells(machines) {
  const sorted = [...machines].sort((a, b) => a.id - b.id)
  const taken = new Set()
  const cells = new Map()
  const claim = (machine, cell) => {
    taken.add(cellKey(cell.col, cell.row))
    cells.set(machine.id, cell)
  }
  const firstFree = () => {
    for (let i = 0; ; i++) {
      const cell = { col: i % GRID_COLS, row: Math.floor(i / GRID_COLS) }
      if (!taken.has(cellKey(cell.col, cell.row))) return cell
    }
  }

  const waiting = []
  sorted.forEach((machine, index) => {
    if (machine.layoutX == null || machine.layoutY == null) {
      waiting.push({ machine, preferred: { col: index % GRID_COLS, row: Math.floor(index / GRID_COLS) } })
      return
    }
    const cell = nearestCell(machine.layoutX, machine.layoutY)
    if (taken.has(cellKey(cell.col, cell.row))) waiting.push({ machine, preferred: null })
    else claim(machine, cell)
  })
  waiting.forEach(({ machine, preferred }) => {
    const free = preferred && !taken.has(cellKey(preferred.col, preferred.row))
    claim(machine, free ? preferred : firstFree())
  })
  return cells
}
