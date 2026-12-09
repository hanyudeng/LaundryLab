<script setup>
import { ref } from 'vue'
import http from '../api/http'

// 跟後端 app.auth.allowed-email-domain 的預設值一致
const SCHOOL_EMAIL_DOMAIN = 'o365.fcu.edu.tw'

const email = ref('')
const password = ref('')
const message = ref('')
const errors = ref({}) // email、password
const error = ref('')
const busy = ref(false)

function validate() {
  const next = {}
  const value = email.value.trim().toLowerCase()
  if (!value) next.email = '請填寫學校信箱'
  else if (!new RegExp(`^[^@\\s]+@${SCHOOL_EMAIL_DOMAIN.replaceAll('.', '\\.')}$`).test(value)) {
    next.email = `請使用學校信箱（學號@${SCHOOL_EMAIL_DOMAIN}）`
  }
  if (!password.value) next.password = '請填寫密碼'
  else if (password.value.length < 8) next.password = '密碼至少要 8 個字元'
  else if (password.value.length > 128) next.password = '密碼最多 128 個字元'
  errors.value = next
  return Object.keys(next).length === 0
}

function clearError(field) {
  const { [field]: _removed, ...rest } = errors.value
  errors.value = rest
}

async function register() {
  message.value = ''
  error.value = ''
  if (!validate()) return
  busy.value = true
  try {
    const response = await http.post('/api/auth/register', { email: email.value, password: password.value })
    message.value = response.data.message
  } catch (cause) {
    if (cause.response?.status === 409) errors.value = { email: '此信箱已註冊' }
    else error.value = '註冊失敗，請稍後再試'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="auth-page">
    <form class="auth-card" novalidate @submit.prevent="register">
      <h1>學生註冊</h1>
      <div class="field">
        <label for="register-email">學校信箱</label>
        <input id="register-email" v-model.trim="email" type="email" autocomplete="email" :placeholder="`學號@${SCHOOL_EMAIL_DOMAIN}`" @input="clearError('email')" />
        <p v-if="errors.email" class="field-error">⚠ {{ errors.email }}</p>
      </div>
      <div class="field">
        <label for="register-password">密碼</label>
        <input id="register-password" v-model="password" type="password" autocomplete="new-password" @input="clearError('password')" />
        <p v-if="errors.password" class="field-error">⚠ {{ errors.password }}</p>
      </div>
      <p v-if="message" role="status">{{ message }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="submit" :disabled="busy">{{ busy ? '送出中…' : '註冊並寄送驗證信' }}</button>
      <router-link to="/login">返回登入</router-link>
    </form>
  </main>
</template>

<style scoped>
.auth-page { min-height: 100vh; display: grid; place-items: center; background: var(--pale); padding: 24px; }
.auth-card { width: min(100%, 420px); display: grid; gap: 18px; background: white; padding: 32px; border-radius: 16px; box-shadow: var(--shadow); }
.field { display: grid; gap: 8px; }
input { padding: 12px; border: 1px solid var(--line); border-radius: 8px; font: inherit; }
button { padding: 12px; border: 0; border-radius: 8px; background: var(--navy); color: white; cursor: pointer; }
.error { color: var(--red); }
.field-error { color: var(--red); font-size: 13px; margin: 0; }
</style>
