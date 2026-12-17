<script setup>
import { computed } from 'vue'

// 列表卡片最上面一排：左邊說明文字，右邊「最後更新 18:32」和重新整理圖示；載入失敗時下面顯示紅字
const props = defineProps({
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  updatedAt: { type: Date, default: null }, // 最後一次成功拿到資料的時間
})
defineEmits(['refresh'])

const updatedText = computed(() => (props.updatedAt
  ? props.updatedAt.toLocaleTimeString('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hour12: false })
  : ''))
</script>

<template>
  <div class="panel-head">
    <p class="note"><slot /></p>
    <div class="refresh-area">
      <span v-if="updatedText" class="updated">最後更新 {{ updatedText }}</span>
      <!-- 只放圖示；載入中圖示會轉，表示正在更新 -->
      <button
        type="button"
        class="refresh-btn"
        :class="{ spinning: loading }"
        :disabled="loading"
        :aria-label="loading ? '載入中' : '重新整理'"
        :title="loading ? '載入中' : '重新整理'"
        @click="$emit('refresh')"
      >
        <span class="material-symbols-outlined" aria-hidden="true">refresh</span>
      </button>
    </div>
  </div>
  <p v-if="error" class="panel-error" role="alert">{{ error }}</p>
</template>

<style scoped>
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.note { color: var(--muted); font-size: 13px; margin: 0; flex: 1; min-width: 200px; }
.refresh-area { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.updated { color: var(--muted); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.refresh-btn {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--navy);
  padding: 0;
  cursor: pointer;
}
.refresh-btn:hover:not(:disabled) { background: #f3f8fc; }
.refresh-btn:disabled { color: var(--muted); cursor: progress; }
.refresh-btn .material-symbols-outlined { font-size: 20px; }
.refresh-btn.spinning .material-symbols-outlined { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .refresh-btn.spinning .material-symbols-outlined { animation: none; } }
.panel-error { color: var(--red); font-size: 13px; margin: 8px 0 0; }
</style>
