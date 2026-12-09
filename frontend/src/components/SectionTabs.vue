<script setup>
// 分組裡的分頁標籤（底線樣式），每個標籤是一個網址，重新整理會停在原本的標籤
// tabs：[{ to: '/admin/overview/machines', label: '機台狀態' }, ...]
defineProps({ tabs: { type: Array, required: true } })
</script>

<template>
  <nav class="section-tabs">
    <RouterLink v-for="tab in tabs" :key="tab.to" :to="tab.to" class="tab" active-class="active">{{ tab.label }}</RouterLink>
  </nav>
</template>

<style scoped>
.section-tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--line);
  margin: 10px 0 18px;
  overflow-x: auto;
  scrollbar-width: none;
}
.tab {
  padding: 10px 14px;
  color: var(--muted);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}
.tab:hover { color: var(--navy); }
.tab.active { color: var(--navy); border-bottom-color: var(--navy); }
</style>
