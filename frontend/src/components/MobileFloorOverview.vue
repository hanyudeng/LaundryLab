<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import FloorPlan from './FloorPlan.vue'
import MachineCard from './MachineCard.vue'

const props = defineProps({
  rooms: { type: Array, required: true },
  activeStatus: { type: String, default: '全部' },
  searchText: { type: String, default: '' },
  showSignal: { type: Boolean, default: true },
})
const openRoomId = ref(null)
const closeButton = ref(null)
const openRoom = computed(() => props.rooms.find(room => room.id === openRoomId.value))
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
        <MachineCard v-for="machine in visibleMachines(room)" :key="machine.id" :machine="machine" :show-signal="showSignal">
          <template #action><slot name="action" :machine="machine" /></template>
        </MachineCard>
      </div>
      <p v-else class="empty">沒有符合條件的機台</p>
    </section>
    <p v-if="!rooms.length" class="empty">目前沒有洗衣間</p>
  </div>

  <Teleport to="body">
    <div v-if="openRoom" class="map-overlay" role="dialog" aria-modal="true" :aria-label="`${openRoom.dorm} ${openRoom.name} 位置圖`" @keydown.esc="openRoomId = null">
      <header class="map-header">
        <div><strong>{{ openRoom.dorm }} · {{ openRoom.name }}</strong><p>左右滑動查看機台位置</p></div>
        <button ref="closeButton" type="button" class="close-button" aria-label="關閉位置圖" @click="openRoomId = null">
          <span class="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </header>
      <div class="map-body">
        <FloorPlan :machines="openRoom.machines" :entrance-side="openRoom.entranceSide" :active-status="activeStatus" :search-text="searchText" :show-signal="showSignal">
          <template #action="{ machine }"><slot name="action" :machine="machine" /></template>
        </FloorPlan>
      </div>
    </div>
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
.map-overlay { position: fixed; inset: 0; z-index: 300; display: flex; flex-direction: column; background: var(--pale); }
.map-header { flex: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: calc(14px + env(safe-area-inset-top)) 16px 14px; background: #fff; border-bottom: 1px solid var(--line); }
.map-header strong { color: var(--navy); font-size: 17px; }
.close-button { width: 44px; height: 44px; border: 1px solid var(--line); border-radius: 10px; background: #fff; color: var(--navy); display: grid; place-items: center; cursor: pointer; }
.map-body { flex: 1; min-width: 0; overflow-y: auto; padding: 18px 12px calc(18px + env(safe-area-inset-bottom)); }
@media (max-width: 380px) { .room-heading { align-items: flex-start; } .map-button { font-size: 11px; padding: 6px 8px; } }
</style>
