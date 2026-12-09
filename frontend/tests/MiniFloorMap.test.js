import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MiniFloorMap from '../src/components/MiniFloorMap.vue'

// 手機「查看位置圖」抽屜裡的小平面圖
const cellTexts = (wrapper) => wrapper.findAll('.cell').map((c) => c.text())

describe('MiniFloorMap 小平面圖', () => {
  it('5 台機台：畫 2 排 6 格，最後一格是空的', () => {
    const machines = ['A6', 'A7', 'A8', 'A9', 'A10'].map((code, i) => ({ id: i + 1, code }))
    expect(cellTexts(mount(MiniFloorMap, { props: { machines } }))).toEqual(['A6', 'A7', 'A8', 'A9', 'A10', ''])
  })

  it('有存座標的機台出現在對的格子', () => {
    const machines = [{ id: 1, code: 'A09', layoutX: 82, layoutY: 65 }]
    const cells = mount(MiniFloorMap, { props: { machines } }).findAll('.cell')
    expect(cells[8].attributes('aria-label')).toBe('第 3 排第 3 格，A09')
  })
})
