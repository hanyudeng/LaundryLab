<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import MiniFloorMap from './MiniFloorMap.vue'
import MachineCard from './MachineCard.vue'

const props = defineProps({
  rooms: { type: Array, required: true },
  activeStatus: { type: String, default: '全部' },
  searchText: { type: String, default: '' },
  showSignal: { type: Boolean, default: true },
  linkReports: { type: Boolean, default: false },
})
const openRoomId = ref(null)
const closeButton = ref(null)
const openRoom = computed(() => props.rooms.find(room => room.id === openRoomId.value))
// 抽屜往下收的動畫還在跑時 openRoom 已經是空的，所以另外記住最後打開的那間，收的過程中內容不會消失
const shownRoom = ref(null)
watch(openRoom, (room) => { if (room) shownRoom.value = room })
function visibleMachines(room) {
  return room.machines.filter(machine =>
    (props.activeStatus === '全部' || machine.status === props.activeStatus)
    && machine.code.toLowerCase().includes(props.searchText.trim().toLowerCase()))
}
let previousOverflow = ''
watch(openRoomId, async (id, previous) => {
  if (id != null && previous == null) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    await nextTick()
    closeButton.value?.focus()
  } else if (id == null && previous != null) {
    document.body.style.overflow = previousOverflow
  }
})
onUnmounted(() => { if (openRoomId.value != null) document.body.style.overflow = previousOverflow })
</script>

<template>
  <div class="mobile-overview">
    <section v-for="room in rooms" :key="room.id" class="room-group">
      <div class="room-heading">
        <div><h2>{{ room.dorm }} · {{ room.name }}</h2><p>{{ visibleMachines(room).length }} 台機台</p></div>
        <button type="button" class="map-button" @click="openRoomId = room.id">
          <span class="material-symbols-outlined" aria-hidden="true">map</span>查看位置圖
        </button>
      </div>
      <div v-if="visibleMachines(room).length" class="machine-list">
        <MachineCard v-for="machine in visibleMachines(room)" :key="machine.id" :machine="machine" :show-signal="showSignal" :link-reports="linkReports">
          <template #action><slot name="action" :machine="machine" /></template>
        </MachineCard>
      </div>
      <p v-else class="empty">沒有符合條件的機台</p>
    </section>
    <p v-if="!rooms.length" class="empty">目前沒有洗衣間</p>
  </div>

  <Teleport to="body">
    <!-- 查看位置圖：從畫面下方滑上來的抽屜；點上面變暗的地方、按 × 或 Esc 都會收回去 -->
    <Transition name="sheet-fade">
      <div v-if="openRoom" class="sheet-backdrop" aria-hidden="true" @click="openRoomId = null"></div>
    </Transition>
    <Transition name="sheet-slide">
      <div v-if="openRoom" class="map-sheet" role="dialog" aria-modal="true" :aria-label="`${shownRoom.dorm} ${shownRoom.name} 位置圖`" @keydown.esc="openRoomId = null">
        <header class="map-header">
          <span class="sheet-handle" aria-hidden="true"></span>
          <div><strong>{{ shownRoom.dorm }} · {{ shownRoom.name }}</strong><p>機台位置示意圖</p></div>
          <button ref="closeButton" type="button" class="close-button" aria-label="關閉位置圖" @click="openRoomId = null">
            <span class="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </header>
        <div class="map-body">
          <!-- 只看位置：機台狀態、按鈕都在下面的列表，這裡不重複 -->
          <MiniFloorMap :machines="shownRoom.machines" :entrance-side="shownRoom.entranceSide" :label="`${shownRoom.dorm} ${shownRoom.name} 機台位置`" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.mobile-overview { display: none; gap: 18px; min-width: 0; }
@media (max-width: 700px) { .mobile-overview { display: grid; } }
.room-group { min-width: 0; background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 14px; box-shadow: var(--shadow); }
.room-heading { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
h2 { color: var(--navy); font-size: 16px; line-height: 1.35; margin: 0; }
.room-heading p, .map-header p { color: var(--muted); font-size: 12px; margin: 3px 0 0; }
.map-button { flex: none; min-height: 44px; display: flex; align-items: center; gap: 3px; border: 1px solid #b8d5e5; border-radius: 10px; background: var(--sky); color: var(--navy); padding: 7px 10px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.map-button .material-symbols-outlined { font-size: 20px; }
.machine-list { display: grid; gap: 9px; }
.empty { color: var(--muted); font-size: 13px; margin: 8px 0; }
.sheet-backdrop { position: fixed; inset: 0; z-index: 300; background: rgba(16, 37, 58, 0.45); }
/* 抽屜：貼著畫面底部，高度跟著內容，最高到畫面的 85%；上緣圓角 */
.map-sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 301;
  max-height: 85vh;
  max-height: 85dvh;
  display: flex;
  flex-direction: column;
  background: var(--pale);
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -8px 24px rgba(16, 37, 58, 0.18);
  overflow: hidden;
}
.map-header { position: relative; flex: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 20px 16px 14px; background: #fff; border-bottom: 1px solid var(--line); }
/* 上緣中間的小把手，看得出是可以收起來的抽屜 */
.sheet-handle { position: absolute; top: 8px; left: 50%; width: 40px; height: 4px; margin-left: -20px; border-radius: 99px; background: #c9d6e1; }
.map-header strong { color: var(--navy); font-size: 17px; }
.close-button { width: 44px; height: 44px; border: 1px solid var(--line); border-radius: 10px; background: #fff; color: var(--navy); display: grid; place-items: center; cursor: pointer; }
.map-body { flex: 1; min-width: 0; overflow-y: auto; padding: 20px 16px calc(24px + env(safe-area-inset-bottom)); }

/* 打開：抽屜從下面滑上來、背景慢慢變暗；收起：反過來 */
.sheet-slide-enter-active, .sheet-slide-leave-active { transition: transform 0.25s ease; }
.sheet-slide-enter-from, .sheet-slide-leave-to { transform: translateY(100%); }
.sheet-fade-enter-active, .sheet-fade-leave-active { transition: opacity 0.25s ease; }
.sheet-fade-enter-from, .sheet-fade-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .sheet-slide-enter-active, .sheet-slide-leave-active, .sheet-fade-enter-active, .sheet-fade-leave-active { transition: none; }
}
@media (max-width: 380px) { .room-heading { align-items: flex-start; } .map-button { font-size: 11px; padding: 6px 8px; } }
</style>
