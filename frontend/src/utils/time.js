// 後端無時區的時間字串依 UTC 解讀；舊資料須先校正為 UTC。
// 顯示時固定轉為台灣時間，避免受使用者裝置時區影響。
export function toDate(value) {
  const text = typeof value === 'string' && !value.endsWith('Z') ? `${value}Z` : value
  return new Date(text)
}

// 完整時間，例如 2026/12/9 21:59:37；沒有值時顯示 fallback
export function fullTime(value, fallback = '尚無紀錄') {
  if (!value) return fallback
  return toDate(value).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false })
}

// 到分鐘的完整日期，例如 2026/12/09 21:59（跟機台卡片的最後訊號同一種寫法）
export function dateTime(value) {
  return toDate(value).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}

// 表格用的短時間，例如 12/09 21:59
export function shortTime(value) {
  return toDate(value).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}
