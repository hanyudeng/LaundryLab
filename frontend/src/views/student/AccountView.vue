<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { ref, computed, onMounted } from 'vue'
import http from '../../api/http'
import navReminders from '../../assets/nav-reminders-literary.png'
import defaultAvatar from '../../assets/student-default-avatar.png'
import logoutIcon from '../../assets/logout-literary.png'

const router = useRouter()
const authStore = useAuthStore()
const line = ref({ linked: false, following: false, botUrl: '' })
const lineLoaded = ref(false) // 第一次拿到綁定狀態前不顯示標籤，避免先閃一下「尚未綁定」
const linkCode = ref('')
const lineError = ref('')
const showLine = ref(false)
const copied = ref(false)

async function loadLine() {
  try { line.value = (await http.get('/api/student/line')).data; lineError.value = ''; lineLoaded.value = true }
  catch { lineError.value = '無法取得 LINE 綁定狀態' }
}
onMounted(loadLine)

// 「通知設定」那一列右邊的狀態標籤，不用點開就知道有沒有綁好
const lineState = computed(() => {
  if (!line.value.linked) return { label: '尚未綁定', cls: 'off' }
  if (!line.value.following) return { label: '請追蹤官方帳號', cls: 'pending' }
  return { label: '已綁定', cls: 'ok' }
})

// 點開時重新拿一次狀態（可能剛在 LINE 完成綁定），收起時不用
function toggleLine() {
  showLine.value = !showLine.value
  if (showLine.value) loadLine()
}

async function createLinkCode() {
  try { linkCode.value = (await http.post('/api/student/line/link-code')).data.code; lineError.value = ''; copied.value = false }
  catch { lineError.value = '無法建立綁定碼' }
}

// 複製「link 綁定碼」，手機上不用自己選字；瀏覽器不讓複製時請學生自己長按選取
async function copyCode() {
  try {
    await navigator.clipboard.writeText(`link ${linkCode.value}`)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    lineError.value = '無法自動複製，請長按上面的文字自行複製'
  }
}

async function unlinkLine() {
  try { await http.delete('/api/student/line'); linkCode.value = ''; await loadLine() }
  catch { lineError.value = '解除綁定失敗' }
}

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
    </div>

    <div class="account-card">
      <div class="profile">
        <div class="avatar"><img :src="defaultAvatar" alt="學生預設頭像：洗衣機門裡的小倉鼠" /></div>
        <div>
          <strong>{{ authStore.email || '尚未登入' }}</strong>
          <div class="sub">學生帳號</div>
        </div>
      </div>

      <button
        type="button"
        class="account-row"
        :class="{ open: showLine }"
        :aria-expanded="showLine"
        aria-controls="line-settings"
        @click="toggleLine"
      >
        <span class="row-label">
          <img class="row-bell" :src="navReminders" alt="" aria-hidden="true" />
          通知設定
        </span>
        <span class="row-end">
          <span v-if="lineLoaded" class="state-tag" :class="lineState.cls">{{ lineState.label }}</span>
          <span class="material-symbols-outlined row-chevron" aria-hidden="true">chevron_right</span>
        </span>
      </button>

      <div v-if="showLine" id="line-settings" class="line-settings">
        <p v-if="lineError" class="line-error" role="alert">{{ lineError }}</p>

        <!-- 還沒綁定：照順序做四步 -->
        <ol v-if="!line.linked" class="line-steps">
          <li>
            <span class="step-num" aria-hidden="true">1</span>
            <div class="step-body">
              <div class="step-title">加入 LINE 官方帳號</div>
              <a v-if="line.botUrl" class="btn secondary" :href="line.botUrl" target="_blank" rel="noopener noreferrer">開啟 LINE 官方帳號</a>
            </div>
          </li>
          <li>
            <span class="step-num" aria-hidden="true">2</span>
            <div class="step-body">
              <div class="step-title">取得綁定碼</div>
              <div class="step-note">綁定碼 10 分鐘內有效</div>
              <button type="button" class="btn" @click="createLinkCode">{{ linkCode ? '重新取得綁定碼' : '取得綁定碼' }}</button>
            </div>
          </li>
          <li>
            <span class="step-num" aria-hidden="true">3</span>
            <div class="step-body">
              <div class="step-title">在 LINE 對話傳送這段文字</div>
              <div v-if="linkCode" class="code-box">
                <code>link {{ linkCode }}</code>
                <button type="button" class="btn secondary small" @click="copyCode">{{ copied ? '已複製' : '複製' }}</button>
              </div>
              <div v-else class="step-note">取得綁定碼後會顯示在這裡</div>
            </div>
          </li>
          <li>
            <span class="step-num" aria-hidden="true">4</span>
            <div class="step-body">
              <div class="step-title">傳送後回來按「重新檢查」</div>
              <button type="button" class="btn secondary" @click="loadLine">重新檢查</button>
            </div>
          </li>
        </ol>

        <!-- 已經綁定：說明現在的狀態，沒追蹤的話提醒去追蹤 -->
        <div v-else class="linked">
          <p v-if="line.following">LINE 已綁定，設定的洗衣提醒會傳到你的 LINE。</p>
          <template v-else>
            <p>LINE 已綁定，但你還沒追蹤官方帳號，追蹤後才收得到通知。</p>
            <a v-if="line.botUrl" class="btn secondary" :href="line.botUrl" target="_blank" rel="noopener noreferrer">開啟 LINE 官方帳號</a>
          </template>
          <div class="unlink">
            <button type="button" class="unlink-btn" @click="unlinkLine">解除 LINE 綁定</button>
            <span class="step-note">解除後，還沒送出的洗衣提醒會一起取消</span>
          </div>
        </div>
      </div>

      <button type="button" class="account-row logout" @click="handleLogout">
        <span class="row-label">
          <img class="row-art" :src="logoutIcon" alt="" aria-hidden="true" />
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

/* 沒有上傳照片時顯示洗衣門裡的小倉鼠。 */
.avatar {
  width: 55px;
  height: 55px;
  border-radius: 50%;
  background: #d7eafa;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.avatar img { display: block; width: 100%; height: 100%; object-fit: contain; }

.profile .sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 2px;
}

/* 下面每一條可點擊的列表項目 */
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

.row-icon {
  color: #617f99;
}

.row-bell { display: block; width: 36px; height: 36px; object-fit: contain; margin: -6px; }
.row-art { display: block; width: 36px; height: 36px; object-fit: contain; margin: -6px; }

/* 右邊：狀態標籤＋箭頭；展開時箭頭轉向下，跟問題回報展開一樣 */
.row-end { display: flex; align-items: center; gap: 10px; }
.row-chevron { color: #6d8498; font-size: 22px; transition: transform 0.2s; }
.account-row.open .row-chevron { transform: rotate(90deg); }

/* 登出那一列文字跟圖示改成紅色，跟其他列區分 */
.account-row.logout {
  color: var(--red);
}

/* 展開的 LINE 綁定區塊 */
.line-settings { padding: 18px 20px 20px; border-top: 1px solid var(--line); }
.line-settings p { margin: 0; }
.line-error { margin-bottom: 14px !important; color: var(--red); font-size: 14px; font-weight: 600; }

/* 綁定步驟：左邊圓形數字，右邊說明和按鈕 */
.line-steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; }
.line-steps li { display: flex; gap: 12px; }
.step-num {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--sky);
  color: var(--navy);
  font-size: 13px;
  font-weight: 700;
  display: grid;
  place-items: center;
}
.step-body { display: grid; gap: 8px; justify-items: start; min-width: 0; padding-top: 2px; }
.step-title { font-weight: 600; color: var(--navy); }
.step-note { font-size: 13px; color: var(--muted); }

/* 綁定碼：虛線框，旁邊放複製按鈕 */
.code-box {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 100%;
  padding: 6px 6px 6px 14px;
  border: 1px dashed #a9c7dc;
  border-radius: 10px;
  background: var(--pale);
}
.code-box code { font-size: 14px; font-weight: 600; color: var(--navy); word-break: break-all; }

/* 已綁定 */
.linked { display: grid; gap: 12px; justify-items: start; color: var(--text); }
.unlink { display: grid; gap: 2px; margin-top: 4px; }
.unlink-btn { justify-self: start; border: 0; background: none; padding: 0; color: var(--red); font: inherit; font-weight: 600; cursor: pointer; }
.unlink-btn:hover { text-decoration: underline; }

/* 按鈕：跟其他頁一樣的主要（深藍）和次要（淺藍）兩種 */
.btn {
  border: 0;
  border-radius: 10px;
  background: var(--navy);
  color: #fff;
  padding: 10px 16px;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  text-decoration: none;
  display: inline-block;
}

.btn.secondary {
  background: var(--sky);
  color: var(--navy);
}

.btn.small { padding: 6px 12px; font-size: 13px; white-space: nowrap; }
</style>
