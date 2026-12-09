import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ListPager from '../src/components/ListPager.vue'

// 列表右下角的分頁按鈕
const mountPager = (pageCount, page) => mount(ListPager, { props: { pageCount, page } })

describe('ListPager 分頁', () => {
  it('超過 7 頁時，中間用「…」省略', () => {
    const shown = mountPager(20, 10).findAll('.page-btn:not([aria-label="上一頁"]):not([aria-label="下一頁"]), .ellipsis').map((el) => el.text())
    expect(shown).toEqual(['1', '…', '8', '9', '10', '11', '12', '…', '20'])
  })

  it('第一頁時「上一頁」不能按', () => {
    expect(mountPager(5, 1).find('[aria-label="上一頁"]').attributes('disabled')).toBeDefined()
  })
})
