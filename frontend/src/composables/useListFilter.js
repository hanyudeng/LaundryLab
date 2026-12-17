import { computed, reactive, watch } from 'vue'
import { toDate } from '../utils/time'

// 時間範圍按鈕的選項（TimeRangeFilter 元件用）
export const RANGE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'today', label: '今天' },
  { value: '7d', label: '最近 7 天' },
  { value: '30d', label: '最近 30 天' },
  { value: 'custom', label: '自訂日期' },
]

function startOfDay(daysAgo) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  return new Date(new Date(`${today}T00:00:00+08:00`).getTime() - daysAgo * 86400000)
}

// 回傳 [開始, 結束]，null 代表那一邊不限制
function rangeBounds(range, from, to) {
  if (range === 'today') return [startOfDay(0), null]
  if (range === '7d') return [startOfDay(6), null]
  if (range === '30d') return [startOfDay(29), null]
  if (range === 'custom') {
    return [from ? new Date(`${from}T00:00:00+08:00`) : null, to ? new Date(`${to}T23:59:59.999+08:00`) : null]
  }
  return [null, null]
}

/**
 * 列表共用的「篩選＋排序＋分頁」。
 * items：回傳資料陣列的函式；fields：這個列表自己的篩選欄位和預設值；
 * match(item, list)：這筆要不要留下；sort(items, list)：排序，不給就照原本順序；
 * timeOf(item)：這筆的時間，給時間範圍篩選用（預設 createdAt）。
 * 時間範圍（range/from/to）每個列表都有，用不到的列表維持「全部」就好。
 * 回傳的 list 可以直接在 template 用 v-model 綁 list.range、list.page 等欄位。
 */
export function useListFilter(items, fields, match, { sort = null, timeOf = (item) => item.createdAt, pageSize = 10 } = {}) {
  const list = reactive({ range: 'all', from: '', to: '', page: 1, ...fields })
  const filterKeys = ['range', 'from', 'to', ...Object.keys(fields)]

  list.dateError = computed(() => (list.range === 'custom' && list.from && list.to && list.from > list.to
    ? '開始日期不能晚於結束日期' : ''))
  list.filtered = computed(() => {
    const [start, end] = rangeBounds(list.range, list.from, list.to)
    const kept = items().filter((item) => {
      if (start || end) {
        const at = toDate(timeOf(item))
        if (start && at < start) return false
        if (end && at > end) return false
      }
      return match(item, list)
    })
    return sort ? sort(kept, list) : kept
  })
  list.pageCount = computed(() => Math.max(1, Math.ceil(list.filtered.length / pageSize)))
  list.paged = computed(() => list.filtered.slice((list.page - 1) * pageSize, list.page * pageSize))

  // 換篩選條件就回到第 1 頁
  watch(() => filterKeys.map((key) => list[key]), () => { list.page = 1 })
  // 重新整理後筆數變少，頁碼不要停在已經不存在的頁
  watch(() => list.pageCount, (count) => { if (list.page > count) list.page = count })
  return list
}
