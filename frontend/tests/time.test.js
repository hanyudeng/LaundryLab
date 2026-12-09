import { describe, expect, it } from 'vitest'
import { dateTime } from '../src/utils/time'
import { signalTime } from '../src/utils/signalTime'

// 時間顯示：測試時區固定是台灣（vitest.config.js）
// Node 的日期格式在日期和時間中間放的是特殊空白（細空白 U+2009），比對前先換成一般空白
const norm = (text) => text.replace(/\s/g, ' ')

describe('time 時間格式', () => {
  it('後端沒帶時區的時間當成 UTC，顯示成台灣時間', () => {
    expect(norm(dateTime('2026-12-02T23:53:00'))).toBe('2026/12/03 07:53')
  })

  it('沒有訊號時顯示「尚無訊號」', () => {
    expect(signalTime(null)).toBe('尚無訊號')
  })
})
