<script setup>
import SectionTabs from '../components/SectionTabs.vue'

// 一個分組頁（例如管理員的「狀態總覽」、舍監的「回報處理」）：上面是分組名稱和分頁標籤，下面放目前分頁的內容
defineProps({
  title: { type: String, required: true },
  tabs: { type: Array, required: true },
})
</script>

<template>
  <div class="admin-section">
    <h1>{{ title }}</h1>
    <SectionTabs :tabs="tabs" />
    <router-view />
  </div>
</template>

<style scoped>
.admin-section { min-width: 0; }
h1 { color: var(--navy); font-size: 25px; margin: 0; }
</style>
