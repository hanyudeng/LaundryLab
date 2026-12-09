<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { onMounted, ref } from 'vue'
import { fetchDormitories } from '../../api/machines'

const router = useRouter()
const authStore = useAuthStore()
const assignedDormitories = ref('載入中…')
onMounted(async () => {
  try {
    const dormitories = await fetchDormitories()
    assignedDormitories.value = dormitories.map((d) => d.name).join('、') || '尚未指派'
  } catch {
    assignedDormitories.value = '無法取得指派資料'
  }
})

// 登出：清掉 store 裡的登入狀態，跳回登入頁
async function handleLogout() {
  await authStore.logout()
  router.push('/login')
}
</script>

<template>
  <div class="account-view">
    <div class="page-head">
      <h1>個人設定</h1>
      <p>舍監個人資料</p>
    </div>

    <div class="account-card">
      <div class="profile">
        <div class="avatar"><span class="material-symbols-outlined" aria-hidden="true">person</span></div>
        <div>
          <strong>{{ authStore.email }}</strong>
          <div class="sub">舍監帳號</div>
          <div class="sub">管理範圍：{{ assignedDormitories }}</div>
        </div>
      </div>

      <button type="button" class="account-row logout" @click="handleLogout">
        <span class="row-label">
          <span class="material-symbols-outlined row-icon" aria-hidden="true">logout</span>
          登出
        </span>
        <span class="material-symbols-outlined row-chevron" aria-hidden="true">chevron_right</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.page-head {
  margin-bottom: 20px;
}

.page-head h1 {
  font-size: 25px;
  color: var(--navy);
  margin: 0;
}

.page-head p {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 13px;
}

/* 設定頁內容少，卡片窄一點靠左，看起來是刻意留白，不會像沒對齊 */
.account-card {
  max-width: 600px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: var(--shadow);
}

/* 頂部的頭像跟基本資料區塊 */
.profile {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  background: var(--sky);
}

/* 頭像：用人像圖示，不放假的姓氏 */
.avatar {
  width: 55px;
  height: 55px;
  border-radius: 50%;
  background: #d7eafa;
  color: var(--navy);
  display: grid;
  place-items: center;
}

.avatar .material-symbols-outlined { font-size: 30px; }

.profile .sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 2px;
}

/* 登出那一列 */
.account-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border: 0;
  border-top: 1px solid var(--line);
  background: #fff;
  text-align: left;
  color: var(--text);
  cursor: pointer;
  font: inherit;
}

.account-row:hover {
  background: var(--pale);
}

.row-label {
  display: flex;
  align-items: center;
  gap: 12px;
}

.row-chevron { color: #6d8498; font-size: 22px; }

/* 登出文字跟圖示用紅色，跟其他列區分 */
.account-row.logout {
  color: var(--red);
}

.account-row.logout .row-icon {
  color: var(--red);
}
</style>
