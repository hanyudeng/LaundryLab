export function signalTime(value) {
  if (!value) return '尚無訊號'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '尚無訊號'
  return date.toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

export function signalDetail(value) {
  return `最後訊號：${signalTime(value)}`
}
