import { afterEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useListFilter } from '../src/composables/useListFilter'

// 列表共用的「篩選＋分頁」：管理員和舍監所有列表都用它
let scope
afterEach(() => scope?.stop())

function makeList(items) {
  let list
  scope = effectScope()
  scope.run(() => {
    list = useListFilter(() => items.value, { status: '全部' }, (item, l) => l.status === '全部' || item.status === l.status)
  })
  return list
}
const makeItems = (n) => ref(Array.from({ length: n }, (_, i) => ({ id: i + 1, status: '未處理', createdAt: '2026-12-09T01:00:00' })))

describe('useListFilter 列表篩選與分頁', () => {
  it('每頁 10 筆，25 筆分成 3 頁', () => {
    const list = makeList(makeItems(25))
    expect(list.pageCount).toBe(3)
    expect(list.paged).toHaveLength(10)
  })

  it('換篩選條件就回到第 1 頁', async () => {
    const list = makeList(makeItems(25))
    list.page = 3
    list.status = '未處理'
    await nextTick()
    expect(list.page).toBe(1)
  })
})
