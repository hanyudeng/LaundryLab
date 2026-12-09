<script setup>
import AppHeader from '../components/AppHeader.vue'

// 底部導覽列的 5 個入口；前三個是分組，點進去上方還有分頁標籤
// 手機上一格只放得下 4 個字，所以分組名稱在這裡用簡稱，頁面標題才寫全名
const navItems = [
  { to: '/admin/facilities', icon: 'domain', label: '場域設備' },
  { to: '/admin/overview', icon: 'monitoring', label: '狀態總覽' },
  { to: '/admin/records', icon: 'assignment', label: '通報紀錄' },
  { to: '/admin/accounts', icon: 'manage_accounts', label: '帳號管理' },
  { to: '/admin/account', icon: 'person', label: '個人設定' },
]
</script>

<template>
  <div class="admin-layout">
    <AppHeader max-width="1160px" />
    <main class="content">
      <!-- 目前網址對應到的頁面內容會顯示在這裡 -->
      <router-view />
    </main>
    <nav class="bottom-nav">
      <div class="nav-inner">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-item"
          active-class="active"
        >
          <span class="material-symbols-outlined">{{ item.icon }}</span>
          <span class="label">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>

<style scoped>
/* 整個管理員端外殼，底部留白讓內容不會被導覽列蓋住 */
.admin-layout {
  min-height: 100vh;
  background: var(--pale);
  padding-bottom: calc(92px + env(safe-area-inset-bottom));
}

/* 中間內容區域，寬度比底部導覽列寬 */
.content {
  max-width: 1160px;
  margin: 0 auto;
  padding: 20px 24px;
}

/* 固定在畫面最下面的白色長條，寬度鋪滿整個畫面 */
.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #fff;
  border-top: 1px solid var(--line);
  z-index: 100;
  padding: 8px 24px calc(8px + env(safe-area-inset-bottom));
}

/* 導覽列裡面實際放 4 個按鈕的區域，寬度跟上面內容對齊、置中 */
.nav-inner {
  max-width: 760px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
}

/* 導覽列單一個項目 */
.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 4px;
  border-radius: 12px;
  color: #768b9e;
  text-decoration: none;
  font-size: 12px;
}

/* 目前所在的那一頁，項目會變成這個樣式 */
.nav-item.active {
  background: var(--sky);
  color: var(--navy);
  font-weight: 700;
}
</style>
