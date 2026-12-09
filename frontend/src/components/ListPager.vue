<script setup>
import { computed } from 'vue'

// 列表右下角的分頁：‹ 1 2 3 4 5 ›
// 超過 7 頁時，中間用「…」省略，例如 ‹ 1 … 4 5 6 7 8 … 20 ›
// 一直顯示，只有一頁時兩個箭頭都是灰的，讓列表高度固定
const props = defineProps({
  pageCount: { type: Number, required: true },
  label: { type: String, default: '分頁' }, // 給螢幕閱讀器的名稱，例如「操作紀錄分頁」
})
const page = defineModel('page', { type: Number, required: true })

const MAX_BUTTONS = 7 // 最多同時顯示幾個頁碼（含頭尾）

// 算出要顯示哪些頁碼，'…' 代表省略
function pageItems(total, current) {
  if (total <= MAX_BUTTONS) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, 6, '…', total]
  if (current >= total - 3) return [1, '…', total - 5, total - 4, total - 3, total - 2, total - 1, total]
  return [1, '…', current - 2, current - 1, current, current + 1, current + 2, '…', total]
}
const items = computed(() => pageItems(props.pageCount, page.value)
  // 「…」只省略一頁時，直接顯示那一頁的數字比較清楚
  .map((item, i, list) => (item === '…' && list[i + 1] - list[i - 1] === 2 ? list[i - 1] + 1 : item)))
</script>

<template>
  <nav class="pager" :aria-label="label">
    <button type="button" class="page-btn" :disabled="page <= 1" aria-label="上一頁" title="上一頁" @click="page--">
      <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
    </button>
    <template v-for="(item, index) in items" :key="`${item}-${index}`">
      <span v-if="item === '…'" class="ellipsis" aria-hidden="true">…</span>
      <button
        v-else
        type="button"
        class="page-btn"
        :class="{ current: item === page }"
        :aria-current="item === page ? 'page' : null"
        :aria-label="`第 ${item} 頁`"
        @click="page = item"
      >{{ item }}</button>
    </template>
    <button type="button" class="page-btn" :disabled="page >= pageCount" aria-label="下一頁" title="下一頁" @click="page++">
      <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
    </button>
  </nav>
</template>

<style scoped>
.pager { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 4px; margin-top: 14px; }
.page-btn {
  min-width: 34px;
  height: 34px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.page-btn:hover:not(:disabled):not(.current) { background: var(--sky); color: var(--navy); }
.page-btn.current { background: var(--navy); color: #fff; cursor: default; }
.page-btn:disabled { color: var(--muted); opacity: .4; cursor: not-allowed; }
.page-btn .material-symbols-outlined { font-size: 22px; }
.ellipsis { min-width: 24px; text-align: center; color: var(--muted); }
</style>
