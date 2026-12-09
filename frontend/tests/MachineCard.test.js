import { describe, expect, it } from 'vitest'
import { RouterLinkStub, mount } from '@vue/test-utils'
import MachineCard from '../src/components/MachineCard.vue'

// 機台卡片：學生、舍監的設備總覽都用它
function mountCard(machine, props = {}) {
  return mount(MachineCard, {
    props: { machine: { dorm: 'A棟宿舍', room: '一樓洗衣間', code: 'A01', status: '可用', ...machine }, ...props },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}
const badgeTexts = (wrapper) => wrapper.findAll('.badge').map((b) => b.text())

describe('MachineCard 機台卡片', () => {
  it('學生：維修中又有回報也只顯示一個標籤', () => {
    expect(badgeTexts(mountCard({ status: '維修中', hasOpenReport: true }))).toEqual(['維修中'])
  })

  it('舍監：維修中又有未結案回報時多一個「待結案」，可以點到回報處理', () => {
    const wrapper = mountCard({ status: '維修中', hasOpenReport: true }, { linkReports: true })
    expect(badgeTexts(wrapper)).toEqual(['維修中', '待結案'])
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({ path: '/supervisor/reports', query: { machine: 'A棟宿舍・一樓洗衣間・A01' } })
  })
})
