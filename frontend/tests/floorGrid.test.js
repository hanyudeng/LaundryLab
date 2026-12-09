import { describe, expect, it } from 'vitest'
import { assignCells } from '../src/utils/floorGrid'

// 平面圖格子：管理員新增機台選的位置、學生／舍監看到的平面圖都靠這裡算
describe('floorGrid 平面圖格子', () => {
  it('有存座標的機台放進最近的格子', () => {
    const cells = assignCells([{ id: 1, layoutX: 50, layoutY: 40 }])
    expect(cells.get(1)).toEqual({ col: 1, row: 1 })
  })

  it('兩台搶同一格：id 小的留下，另一台補到第一個空格', () => {
    const cells = assignCells([
      { id: 2, layoutX: 19, layoutY: 16 },
      { id: 1, layoutX: 18, layoutY: 15 },
    ])
    expect(cells.get(1)).toEqual({ col: 0, row: 0 })
    expect(cells.get(2)).toEqual({ col: 1, row: 0 })
  })
})
