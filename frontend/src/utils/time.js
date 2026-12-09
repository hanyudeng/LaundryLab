// 後端給的時間字串沒有時區，前端一律當成國際標準時間（UTC）來解讀。
// 注意：操作紀錄、回報的時間目前後端存成台灣時間，畫面會快 8 小時，要等後端統一改成 UTC。
export function toDate(value) {
  const text = typeof value === 'string' && !value.endsWith('Z') ? `${value}Z` : value
  return new Date(text)
}

// 完整時間，例如 2026/12/9 21:59:37；沒有值時顯示 fallback
export function fullTime(value, fallback = '尚無紀錄') {
  if (!value) return fallback
  return toDate(value).toLocaleString('zh-TW', { hour12: false })
}

// 到分鐘的完整日期，例如 2026/12/09 21:59（跟機台卡片的最後訊號同一種寫法）
export function dateTime(value) {
  return toDate(value).toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}

// 表格用的短時間，例如 12/09 21:59
export function shortTime(value) {
  return toDate(value).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}
