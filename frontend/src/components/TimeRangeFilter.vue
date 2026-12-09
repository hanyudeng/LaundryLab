<script setup>
import { RANGE_OPTIONS } from '../composables/useListFilter'

// 時間範圍按鈕（全部、今天、最近 7 天、最近 30 天、自訂日期）＋篩選列。
// 選「自訂日期」時，開始、結束日期會跟 slot 裡的其他篩選欄位排在同一排。
const range = defineModel('range', { type: String, required: true })
const from = defineModel('from', { type: String, default: '' })
const to = defineModel('to', { type: String, default: '' })
</script>

<template>
  <div class="chip-row" role="group" aria-label="時間範圍">
    <button
      v-for="option in RANGE_OPTIONS"
      :key="option.value"
      type="button"
      class="chip"
      :class="{ selected: range === option.value }"
      :aria-pressed="range === option.value"
      @click="range = option.value"
    >{{ option.label }}</button>
  </div>
  <div class="filter-row">
    <template v-if="range === 'custom'">
      <label>開始日期
        <input v-model="from" type="date" :max="to || undefined" />
      </label>
      <label>結束日期
        <input v-model="to" type="date" :min="from || undefined" />
      </label>
    </template>
    <slot />
  </div>
</template>
