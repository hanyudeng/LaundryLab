import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../src/stores/auth'
import router from '../src/router'

// 頁面權限：直接把登入狀態放進 store（checked: true），不會真的呼叫後端
function loginAs(role) {
  const auth = useAuthStore()
  auth.user = role ? { email: 'test@o365.fcu.edu.tw', role } : null
  auth.checked = true
}
async function go(path) {
  await router.push(path).catch(() => {})
  return router.currentRoute.value.path
}

beforeEach(async () => {
  setActivePinia(createPinia())
  loginAs(null)
  await go('/login')
})

describe('router 頁面權限', () => {
  it('沒登入：進任何頁面都導到登入頁', async () => {
    expect(await go('/supervisor/reports')).toBe('/login')
  })

  it('學生：打開管理員頁面會被導回學生首頁', async () => {
    loginAs('STUDENT')
    expect(await go('/admin/overview/machines')).toBe('/student/equipment')
  })
})
