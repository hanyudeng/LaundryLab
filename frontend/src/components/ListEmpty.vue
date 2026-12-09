<script setup>
// 列表沒有資料時的虛線框，訊息置中，會撐滿列表區的高度。
// error 為 true 時改成紅字（例如日期選反了）
defineProps({ error: { type: Boolean, default: false } })
</script>

<template>
  <div class="list-empty">
    <p :class="{ error }" :role="error ? 'alert' : null"><template v-if="error">⚠ </template><slot /></p>
  </div>
</template>

<style scoped>
.list-empty {
  flex: 1;
  display: grid;
  place-items: center;
  text-align: center;
  border: 1px dashed var(--line);
  border-radius: 10px;
  margin-top: 8px;
  padding: 18px;
}
.list-empty p { margin: 0; color: var(--muted); }
.list-empty p.error { color: var(--red); font-size: 13px; }
</style>
