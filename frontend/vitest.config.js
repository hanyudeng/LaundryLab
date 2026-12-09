import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// 前端單元測試設定（npm test）
// 時區固定成台灣：時間格式的測試不管在誰的電腦上跑，結果都一樣
process.env.TZ = 'Asia/Taipei'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom', // 在終端機裡模擬瀏覽器，元件才掛得起來
    include: ['tests/**/*.test.js'],
    env: { TZ: 'Asia/Taipei' },
  },
})
