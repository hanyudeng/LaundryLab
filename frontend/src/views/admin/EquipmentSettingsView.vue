<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useFacilitiesStore } from '../../stores/facilities'
import LayoutGridPicker from '../../components/LayoutGridPicker.vue'
import ListEmpty from '../../components/ListEmpty.vue'
import { MAX_ROWS, assignCells, cellPosition, nearestCell } from '../../utils/floorGrid'

const facilitiesStore = useFacilitiesStore()
let refreshTimer
onMounted(() => {
  facilitiesStore.load()
  refreshTimer = window.setInterval(() => { if (!document.hidden && !editingItem.value && !showAddMachineModal.value) facilitiesStore.load() }, 5000)
})
onUnmounted(() => window.clearInterval(refreshTimer))
const actionError = ref('')

// 搜尋機台編號、依宿舍/洗衣間篩選、啟用狀態篩選
const search = ref('')
const dormitoryFilter = ref('')
const roomFilter = ref('')
const statusFilter = ref('全部')

function roomsOf(dormitoryId) {
  return facilitiesStore.rooms.filter((r) => r.dormitoryId === dormitoryId)
}

function roomOf(roomId) {
  return facilitiesStore.rooms.find((r) => r.id === roomId) || null
}

const operationLabels = { AVAILABLE: '可用', RUNNING: '使用中', MAINTENANCE: '維修中', REPORTED: '待檢查' }

function matchesStatus(item) {
  if (statusFilter.value === '啟用中') return item.isActive
  if (statusFilter.value === '已停用') return !item.isActive
  return true
}

// 某個洗衣間底下符合搜尋/啟用狀態篩選的機台
function machinesOfRoom(roomId) {
  let list = facilitiesStore.machines.filter((m) => m.roomId === roomId).filter(matchesStatus)
  const keyword = search.value.trim().toLowerCase()
  if (keyword) list = list.filter((m) => m.code.toLowerCase().includes(keyword))
  return list
}

// 有在搜尋、篩選洗衣間、或篩選啟用狀態時，隱藏沒有符合資料的宿舍／洗衣間，結果比較乾淨
const hasActiveQuery = computed(
  () => search.value.trim() !== '' || roomFilter.value !== '' || statusFilter.value !== '全部'
)

// 某個宿舍底下符合篩選條件的洗衣間
function visibleRoomsOf(dormitoryId) {
  let list = roomsOf(dormitoryId)
  if (roomFilter.value) list = list.filter((r) => r.id === Number(roomFilter.value))
  if (hasActiveQuery.value) list = list.filter((r) => machinesOfRoom(r.id).length > 0)
  return list
}

const visibleDormitories = computed(() => {
  let list = facilitiesStore.dormitories
  if (dormitoryFilter.value) list = list.filter((d) => d.id === Number(dormitoryFilter.value))
  if (hasActiveQuery.value) list = list.filter((d) => visibleRoomsOf(d.id).length > 0)
  return list
})

// 洗衣間篩選的選項：如果已經選了宿舍，只列出該宿舍底下的洗衣間
const roomFilterOptions = computed(() => {
  if (dormitoryFilter.value) return roomsOf(Number(dormitoryFilter.value))
  return facilitiesStore.rooms
})

// ------- 樹狀表格：收合、數量、洗程 -------

// 預設只展開到洗衣間：宿舍預設打開、洗衣間預設收起來，點了才看到底下的機台。
// 有在搜尋或篩選時一律展開，才看得到結果
const collapsedDorms = ref(new Set()) // 被收起來的宿舍（預設沒有）
const expandedRooms = ref(new Set()) // 被打開的洗衣間（預設沒有）
function toggleSet(setRef, id) {
  const next = new Set(setRef.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  setRef.value = next
}
const toggleDorm = (id) => toggleSet(collapsedDorms, id)
const toggleRoom = (id) => toggleSet(expandedRooms, id)
const isDormOpen = (id) => hasActiveQuery.value || !collapsedDorms.value.has(id)
const isRoomOpen = (id) => hasActiveQuery.value || expandedRooms.value.has(id)

// 收起來也看得出裡面有什麼：宿舍顯示幾間、幾台；洗衣間顯示幾台、幾台停用
function dormCountText(dormitoryId) {
  const roomIds = roomsOf(dormitoryId).map((r) => r.id)
  const machineCount = facilitiesStore.machines.filter((m) => roomIds.includes(m.roomId)).length
  return `${roomIds.length} 間 · ${machineCount} 台`
}
function roomCountText(roomId) {
  const machines = facilitiesStore.machines.filter((m) => m.roomId === roomId)
  const off = machines.filter((m) => !m.isActive).length
  return off ? `${machines.length} 台（${off} 台停用）` : `${machines.length} 台`
}

// 目前畫面上（套用篩選後）有幾棟、幾間、幾台
const summaryText = computed(() => {
  const rooms = visibleDormitories.value.flatMap((d) => visibleRoomsOf(d.id))
  const machineCount = rooms.reduce((sum, r) => sum + machinesOfRoom(r.id).length, 0)
  return `${visibleDormitories.value.length} 棟宿舍 · ${rooms.length} 間洗衣間 · ${machineCount} 台機台`
})

const cycleText = (machine) => `${Math.round(machine.defaultCycleSeconds / 60)} 分`
const operationClass = { AVAILABLE: 'ok', RUNNING: 'running', MAINTENANCE: 'repair', REPORTED: 'pending' }

// ------- 行內新增宿舍 -------

const showAddDormitoryRow = ref(false)
const newDormitoryName = ref('')
const newDormitoryError = ref('')

async function openAddDormitoryRow() {
  showAddDormitoryRow.value = true
  newDormitoryName.value = ''
  newDormitoryError.value = ''
  // 新增宿舍的欄位在列表最下面，從右上角按的時候捲過去，游標直接放進去
  await nextTick()
  const input = document.getElementById('new-dormitory-name')
  input?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  input?.focus({ preventScroll: true })
}

function cancelAddDormitory() {
  showAddDormitoryRow.value = false
  newDormitoryName.value = ''
  newDormitoryError.value = ''
}

async function submitAddDormitory() {
  const name = newDormitoryName.value.trim()
  newDormitoryError.value = name ? '' : '請填寫宿舍名稱'
  if (!name) return
  try { await facilitiesStore.addDormitory(name) } catch { newDormitoryError.value = '新增宿舍失敗，請稍後再試'; return }
  cancelAddDormitory()
}

// ------- 行內新增洗衣間（同一時間只開一個） -------

const addRoomForDormitoryId = ref(null)
const newRoomName = ref('')
const newRoomLocation = ref('')
const newRoomError = ref('')

function openAddRoomRow(dormitoryId) {
  addRoomForDormitoryId.value = dormitoryId
  newRoomName.value = ''
  newRoomLocation.value = ''
  newRoomError.value = ''
}

function cancelAddRoom() {
  addRoomForDormitoryId.value = null
}

async function submitAddRoom(dormitoryId) {
  const name = newRoomName.value.trim()
  newRoomError.value = name ? '' : '請填寫洗衣間名稱'
  if (!name) return
  try { await facilitiesStore.addRoom(dormitoryId, name, newRoomLocation.value.trim()) } catch { newRoomError.value = '新增洗衣間失敗，請稍後再試'; return }
  cancelAddRoom()
}

// 每個欄位各自的錯誤訊息，改了那個欄位就把它的錯誤拿掉
function withoutKey(errors, key) {
  const { [key]: _removed, ...rest } = errors
  return rest
}

function cycleMinutesError(value) {
  if (value === '' || value == null) return '請填寫預設洗程分鐘數'
  const minutes = Number(value)
  if (!Number.isInteger(minutes) || minutes <= 0) return '洗程分鐘數必須是大於 0 的整數'
  return ''
}

// ------- 新增機台（從洗衣間底下的「＋ 新增機台」打開，宿舍和洗衣間自動帶好） -------

const showAddMachineModal = ref(false)
const addMachineDormitoryId = ref('')
const addMachineRoomId = ref('')
const addMachineCode = ref('')
const addMachineCycleMinutes = ref('')
const addMachinePosition = ref(null)
const addMachineErrors = ref({}) // dormitory、room、code、cycle、position
const addMachineSubmitError = ref('')

const addMachineRoomOptions = computed(() => {
  if (!addMachineDormitoryId.value) return []
  return roomsOf(Number(addMachineDormitoryId.value))
})

const addMachineRoomMachines = computed(() => {
  if (!addMachineRoomId.value) return []
  return facilitiesStore.machines.filter((m) => m.roomId === Number(addMachineRoomId.value))
})

function openAddMachineModal(dormitoryId, roomId) {
  addMachineDormitoryId.value = String(dormitoryId)
  addMachineRoomId.value = String(roomId)
  addMachineCode.value = ''
  addMachineCycleMinutes.value = ''
  addMachinePosition.value = null
  addMachineErrors.value = {}
  addMachineSubmitError.value = ''
  showAddMachineModal.value = true
}

function closeAddMachineModal() {
  showAddMachineModal.value = false
}

function clearAddMachineError(field) {
  addMachineErrors.value = withoutKey(addMachineErrors.value, field)
}

function onAddMachineDormitoryChange() {
  addMachineRoomId.value = ''
  addMachinePosition.value = null
  clearAddMachineError('dormitory')
}

function onAddMachineRoomChange() {
  addMachinePosition.value = null
  clearAddMachineError('room')
}

watch(addMachinePosition, (position) => { if (position) clearAddMachineError('position') })

async function submitAddMachine() {
  const roomId = Number(addMachineRoomId.value)
  const code = addMachineCode.value.trim()
  const errors = {}
  if (!addMachineDormitoryId.value) errors.dormitory = '請選擇宿舍'
  if (!roomId) errors.room = '請選擇洗衣間'
  if (!code) errors.code = '請填寫機台編號'
  else if (facilitiesStore.machines.some((m) => m.roomId === roomId && m.code === code)) errors.code = '這個洗衣間已有這個編號'
  const cycleError = cycleMinutesError(addMachineCycleMinutes.value)
  if (cycleError) errors.cycle = cycleError
  if (roomId && !addMachinePosition.value) errors.position = '請在平面圖上點選位置'
  addMachineErrors.value = errors
  addMachineSubmitError.value = ''
  if (Object.keys(errors).length) return

  const minutes = Number(addMachineCycleMinutes.value)
  try {
    await facilitiesStore.addMachine(roomId, code, minutes * 60, addMachinePosition.value.x, addMachinePosition.value.y)
  } catch { addMachineSubmitError.value = '新增失敗，請稍後再試'; return }

  // 新增完直接把篩選切到這個洗衣間，馬上看到結果
  dormitoryFilter.value = addMachineDormitoryId.value
  roomFilter.value = addMachineRoomId.value

  closeAddMachineModal()
}

// ------- 編輯宿舍／洗衣間／機台（各自獨立，不互相牽動） -------

const editingItem = ref(null) // { level: 'dormitory'|'room'|'machine', id, roomId? } 或 null
const editName = ref('')
const editLocation = ref('')
const editEntrance = ref('RIGHT')
const editPosition = ref(null)
const editCode = ref('')
const editCycleMinutes = ref('')
const editReason = ref('')
const editActive = ref(true) // 狀態：true 啟用中、false 已停用
const editErrors = ref({}) // name、code、cycle、position、reason
const editSubmitError = ref('')

function clearEditError(field) {
  editErrors.value = withoutKey(editErrors.value, field)
}

watch(editPosition, (position) => { if (position) clearEditError('position') })

function resetEditErrors() {
  editErrors.value = {}
  editSubmitError.value = ''
}

// 選「已停用」時，提醒會影響到哪些東西
const editDisableHint = computed(() => {
  if (!editingItem.value || editActive.value) return ''
  if (editingItem.value.level === 'dormitory') return '停用後，學生和舍監會看不到這棟宿舍，以及底下所有洗衣間和機台。'
  if (editingItem.value.level === 'room') return '停用後，學生和舍監會看不到這間洗衣間，以及底下所有機台。'
  return '停用後，學生和舍監會看不到這台機台，也不會再接受它的訊號。'
})

const editModalTitle = computed(() => {
  if (!editingItem.value) return ''
  if (editingItem.value.level === 'dormitory') return '編輯宿舍'
  if (editingItem.value.level === 'room') return '編輯洗衣間'
  return '編輯機台'
})

function openEditDormitory(dormitory) {
  editingItem.value = { level: 'dormitory', id: dormitory.id }
  editName.value = dormitory.name
  editActive.value = dormitory.isActive
  editReason.value = ''
  resetEditErrors()
}

function openEditRoom(room) {
  editingItem.value = { level: 'room', id: room.id }
  editName.value = room.name
  editActive.value = room.isActive
  editLocation.value = room.location || ''
  editEntrance.value = room.entranceSide || 'RIGHT'
  editReason.value = ''
  resetEditErrors()
}

const editRoomMachines = computed(() => {
  if (!editingItem.value || editingItem.value.level !== 'machine') return []
  return facilitiesStore.machines.filter((m) => m.roomId === editingItem.value.roomId)
})

// 機台目前在平面圖上的那一格；停用中的機台不在平面圖上，原本存的格子沒被別台佔走才沿用
function currentGridPosition(machine) {
  const active = facilitiesStore.machines.filter((m) => m.roomId === machine.roomId && m.isActive)
  const cells = assignCells(active)
  let cell = cells.get(machine.id)
  if (!cell && machine.layoutX != null && machine.layoutY != null) {
    const saved = nearestCell(machine.layoutX, machine.layoutY)
    const taken = [...cells.values()].some((c) => c.col === saved.col && c.row === saved.row)
    if (!taken) cell = saved
  }
  return cell && cell.row < MAX_ROWS ? cellPosition(cell.col, cell.row) : null
}

function openEditMachine(machine) {
  editingItem.value = { level: 'machine', id: machine.id, roomId: machine.roomId }
  editCode.value = machine.code
  editActive.value = machine.isActive
  editCycleMinutes.value = String(Math.round(machine.defaultCycleSeconds / 60))
  editReason.value = ''
  editPosition.value = currentGridPosition(machine)
  resetEditErrors()
}

function closeEditModal() {
  editingItem.value = null
}

function validateEdit(level, id) {
  const errors = {}
  if (level === 'dormitory' && !editName.value.trim()) errors.name = '請填寫宿舍名稱'
  if (level === 'room' && !editName.value.trim()) errors.name = '請填寫洗衣間名稱'
  if (level === 'machine') {
    const code = editCode.value.trim()
    if (!code) errors.code = '請填寫機台編號'
    else if (facilitiesStore.machines.some((m) => m.roomId === editingItem.value.roomId && m.code === code && m.id !== id)) {
      errors.code = '這個洗衣間已有這個編號'
    }
    const cycleError = cycleMinutesError(editCycleMinutes.value)
    if (cycleError) errors.cycle = cycleError
    // 停用的機台不會出現在平面圖上，不用選位置；啟用時才要選
    if (editActive.value && !editPosition.value) errors.position = '請在平面圖上點選位置'
  }
  if (!editReason.value.trim()) errors.reason = '請填寫變更原因'
  return errors
}

async function submitEdit() {
  const { level, id } = editingItem.value
  editErrors.value = validateEdit(level, id)
  editSubmitError.value = ''
  if (Object.keys(editErrors.value).length) return

  const reason = editReason.value.trim()
  try {
    if (level === 'dormitory') {
      await facilitiesStore.updateDormitory(id, { name: editName.value.trim(), isActive: editActive.value, reason })
    } else if (level === 'room') {
      await facilitiesStore.updateRoom(id, {
        name: editName.value.trim(),
        location: editLocation.value.trim(),
        entranceSide: editEntrance.value,
        isActive: editActive.value,
        reason,
      })
    } else {
      await facilitiesStore.updateMachine(id, {
        code: editCode.value.trim(),
        defaultCycleSeconds: Number(editCycleMinutes.value) * 60,
        isActive: editActive.value,
        reason,
        // 停用時沒選位置就不送，後端會保留原本存的位置
        layoutX: editPosition.value?.x,
        layoutY: editPosition.value?.y,
      })
    }
  } catch {
    editSubmitError.value = '更新失敗，請稍後再試'
    return
  }

  closeEditModal()
}
</script>

<template>
  <div class="settings-view">
    <p v-if="facilitiesStore.error || actionError" role="alert">{{ facilitiesStore.error || actionError }} <button type="button" @click="facilitiesStore.load()">重試</button></p>

    <section class="data-panel">
      <!-- 篩選都用下拉框，跟其他列表一樣靠右。要啟用或停用，到每一列的「編輯」裡改 -->
      <div class="filter-row">
        <label>宿舍
          <select v-model="dormitoryFilter" @change="roomFilter = ''">
            <option value="">全部宿舍</option>
            <option v-for="d in facilitiesStore.dormitories" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          </select>
        </label>
        <label>洗衣間
          <select v-model="roomFilter">
            <option value="">全部洗衣間</option>
            <option v-for="r in roomFilterOptions" :key="r.id" :value="String(r.id)">{{ r.name }}</option>
          </select>
        </label>
        <label>狀態
          <select v-model="statusFilter">
            <option value="全部">全部狀態</option>
            <option value="啟用中">啟用中</option>
            <option value="已停用">已停用</option>
          </select>
        </label>
        <label>搜尋機台
          <input v-model="search" type="search" placeholder="輸入機台編號" />
        </label>
      </div>
      <div class="tree-summary">
        <p class="result-count">{{ summaryText }}</p>
        <button type="button" class="add-dorm-btn" @click="openAddDormitoryRow">
          <span class="material-symbols-outlined">add</span>新增宿舍
        </button>
      </div>

      <!-- 樹狀表格：宿舍 › 洗衣間 › 機台，可以收合；欄位跟其他列表一樣對齊 -->
      <div class="tree-table">
        <div class="tree-row tree-head" aria-hidden="true">
          <span>名稱</span><span>啟用</span><span>使用狀態</span><span>洗程</span><span></span>
        </div>

        <template v-for="d in visibleDormitories" :key="d.id">
          <div class="tree-row dorm-row">
            <div class="cell-name">
              <button type="button" class="toggle" :aria-expanded="isDormOpen(d.id)" :aria-label="`${isDormOpen(d.id) ? '收合' : '展開'} ${d.name}`" @click="toggleDorm(d.id)">
                <span class="material-symbols-outlined">{{ isDormOpen(d.id) ? 'expand_more' : 'chevron_right' }}</span>
              </button>
              <span class="name">{{ d.name }}</span>
              <span class="count">{{ dormCountText(d.id) }}</span>
            </div>
            <div class="cell-active"><span class="state-tag" :class="d.isActive ? 'ok' : 'off'">{{ d.isActive ? '啟用中' : '已停用' }}</span></div>
            <div class="cell-usage"></div><div class="cell-cycle"></div>
            <div class="cell-edit">
              <button type="button" class="icon-btn" :aria-label="`編輯 ${d.name}`" @click="openEditDormitory(d)"><span class="material-symbols-outlined">edit</span></button>
            </div>
          </div>

          <template v-if="isDormOpen(d.id)">
            <template v-for="r in visibleRoomsOf(d.id)" :key="r.id">
              <div class="tree-row room-row">
                <div class="cell-name">
                  <button type="button" class="toggle" :aria-expanded="isRoomOpen(r.id)" :aria-label="`${isRoomOpen(r.id) ? '收合' : '展開'} ${r.name}`" @click="toggleRoom(r.id)">
                    <span class="material-symbols-outlined">{{ isRoomOpen(r.id) ? 'expand_more' : 'chevron_right' }}</span>
                  </button>
                  <span class="name">{{ r.name }}</span>
                  <span class="count">{{ roomCountText(r.id) }}</span>
                </div>
                <div class="cell-active"><span class="state-tag" :class="r.isActive ? 'ok' : 'off'">{{ r.isActive ? '啟用中' : '已停用' }}</span></div>
                <div class="cell-usage"></div><div class="cell-cycle"></div>
                <div class="cell-edit">
                  <button type="button" class="icon-btn" :aria-label="`編輯 ${r.name}`" @click="openEditRoom(r)"><span class="material-symbols-outlined">edit</span></button>
                </div>
              </div>

              <template v-if="isRoomOpen(r.id)">
                <div v-for="m in machinesOfRoom(r.id)" :key="m.id" class="tree-row machine-row" :class="{ inactive: !m.isActive }">
                  <div class="cell-name"><span class="name">{{ m.code }}</span></div>
                  <div class="cell-active"><span class="state-tag" :class="m.isActive ? 'ok' : 'off'">{{ m.isActive ? '啟用中' : '已停用' }}</span></div>
                  <div class="cell-usage">
                    <span v-if="m.isActive" class="state-tag" :class="operationClass[m.operationStatus] || 'ok'">{{ operationLabels[m.operationStatus] || '可用' }}</span>
                    <span v-else class="muted">—</span>
                  </div>
                  <div class="cell-cycle">{{ cycleText(m) }}</div>
                  <div class="cell-edit">
                    <button type="button" class="icon-btn" :aria-label="`編輯 ${m.code}`" @click="openEditMachine(m)"><span class="material-symbols-outlined">edit</span></button>
                  </div>
                </div>
                <p v-if="machinesOfRoom(r.id).length === 0" class="tree-note level-2">沒有符合條件的機台</p>
                <button type="button" class="inline-add-link level-2" @click="openAddMachineModal(d.id, r.id)">＋ 新增機台</button>
              </template>
            </template>

            <p v-if="visibleRoomsOf(d.id).length === 0" class="tree-note level-1">這個宿舍沒有符合條件的洗衣間</p>

            <!-- 行內新增洗衣間 -->
            <div v-if="addRoomForDormitoryId === d.id" class="inline-add-form level-1">
              <input v-model="newRoomName" placeholder="洗衣間名稱" aria-label="洗衣間名稱" @input="newRoomError = ''" />
              <p v-if="newRoomError" class="field-error">⚠ {{ newRoomError }}</p>
              <input v-model="newRoomLocation" placeholder="位置（選填）" aria-label="位置" />
              <div class="inline-add-actions">
                <button type="button" class="btn secondary" @click="cancelAddRoom">取消</button>
                <button type="button" class="btn" @click="submitAddRoom(d.id)">儲存</button>
              </div>
            </div>
            <button v-else type="button" class="inline-add-link level-1" @click="openAddRoomRow(d.id)">＋ 新增洗衣間</button>
          </template>
        </template>

        <ListEmpty v-if="visibleDormitories.length === 0">{{ facilitiesStore.dormitories.length ? '沒有符合條件的資料' : '目前沒有資料' }}</ListEmpty>

        <!-- 行內新增宿舍 -->
        <div v-if="showAddDormitoryRow" class="inline-add-form level-0">
          <input id="new-dormitory-name" v-model="newDormitoryName" placeholder="宿舍名稱" aria-label="宿舍名稱" @input="newDormitoryError = ''" />
          <p v-if="newDormitoryError" class="field-error">⚠ {{ newDormitoryError }}</p>
          <div class="inline-add-actions">
            <button type="button" class="btn secondary" @click="cancelAddDormitory">取消</button>
            <button type="button" class="btn" @click="submitAddDormitory">儲存</button>
          </div>
        </div>
        <button v-else type="button" class="inline-add-link level-0" @click="openAddDormitoryRow">＋ 新增宿舍</button>
      </div>
    </section>

    <!-- 新增機台 Modal -->
    <Teleport to="body">
      <div v-if="showAddMachineModal" class="modal-overlay" @click.self="closeAddMachineModal">
        <div class="modal-card">
          <div class="modal-head">
            <h2>新增機台</h2>
            <button type="button" class="icon-btn" aria-label="關閉" @click="closeAddMachineModal">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <form class="modal-form" novalidate @submit.prevent="submitAddMachine">
            <div class="field-group">
              <label for="add-machine-dormitory">宿舍</label>
              <select id="add-machine-dormitory" v-model="addMachineDormitoryId" @change="onAddMachineDormitoryChange">
                <option value="" disabled>請選擇宿舍</option>
                <option v-for="d in facilitiesStore.dormitories" :key="d.id" :value="String(d.id)">
                  {{ d.name }}
                </option>
              </select>
              <p v-if="addMachineErrors.dormitory" class="field-error">⚠ {{ addMachineErrors.dormitory }}</p>
            </div>

            <div class="field-group">
              <label for="add-machine-room">洗衣間</label>
              <select id="add-machine-room" v-model="addMachineRoomId" :disabled="!addMachineDormitoryId" @change="onAddMachineRoomChange">
                <option value="" disabled>請選擇洗衣間</option>
                <option v-for="r in addMachineRoomOptions" :key="r.id" :value="String(r.id)">
                  {{ r.name }}
                </option>
              </select>
              <p v-if="addMachineErrors.room" class="field-error">⚠ {{ addMachineErrors.room }}</p>
            </div>

            <div class="field-group">
              <label for="add-machine-code">機台編號</label>
              <input id="add-machine-code" v-model="addMachineCode" placeholder="機台編號" @input="clearAddMachineError('code')" />
              <p v-if="addMachineErrors.code" class="field-error">⚠ {{ addMachineErrors.code }}</p>
            </div>

            <div class="field-group">
              <label for="add-machine-cycle">預設洗程（分鐘）</label>
              <input id="add-machine-cycle" v-model="addMachineCycleMinutes" type="number" min="1" step="1" placeholder="分鐘" @input="clearAddMachineError('cycle')" />
              <p v-if="addMachineErrors.cycle" class="field-error">⚠ {{ addMachineErrors.cycle }}</p>
            </div>

            <div v-if="addMachineRoomId" class="field-group">
              <label>平面圖位置</label>
              <LayoutGridPicker v-model="addMachinePosition" :machines="addMachineRoomMachines"
                :current-label="addMachineCode.trim()" :entrance-side="roomOf(Number(addMachineRoomId))?.entranceSide || 'RIGHT'" />
              <p v-if="addMachineErrors.position" class="field-error">⚠ {{ addMachineErrors.position }}</p>
            </div>

            <p v-if="addMachineSubmitError" class="field-error" role="alert">{{ addMachineSubmitError }}</p>

            <div class="modal-actions">
              <button type="button" class="btn secondary" @click="closeAddMachineModal">取消</button>
              <button type="submit" class="btn">確認</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- 編輯 Modal -->
    <Teleport to="body">
      <div v-if="editingItem" class="modal-overlay" @click.self="closeEditModal">
        <div class="modal-card">
          <div class="modal-head">
            <h2>{{ editModalTitle }}</h2>
            <button type="button" class="icon-btn" aria-label="關閉" @click="closeEditModal">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <form class="modal-form" novalidate @submit.prevent="submitEdit">
            <div v-if="editingItem.level === 'dormitory'" class="field-group">
              <label for="edit-dormitory-name">宿舍名稱</label>
              <input id="edit-dormitory-name" v-model="editName" placeholder="宿舍名稱" @input="clearEditError('name')" />
              <p v-if="editErrors.name" class="field-error">⚠ {{ editErrors.name }}</p>
            </div>

            <template v-else-if="editingItem.level === 'room'">
              <div class="field-group">
                <label for="edit-room-name">洗衣間名稱</label>
                <input id="edit-room-name" v-model="editName" placeholder="洗衣間名稱" @input="clearEditError('name')" />
                <p v-if="editErrors.name" class="field-error">⚠ {{ editErrors.name }}</p>
              </div>
              <div class="field-group">
                <label>位置</label>
                <input v-model="editLocation" placeholder="位置（選填）" />
              </div>
              <div class="field-group">
                <label>入口方向</label>
                <select v-model="editEntrance"><option value="RIGHT">右側</option><option value="LEFT">左側</option><option value="TOP">上方</option><option value="BOTTOM">下方</option></select>
              </div>
            </template>

            <template v-else>
              <div class="field-group">
                <label for="edit-machine-code">機台編號</label>
                <input id="edit-machine-code" v-model="editCode" placeholder="機台編號" @input="clearEditError('code')" />
                <p v-if="editErrors.code" class="field-error">⚠ {{ editErrors.code }}</p>
              </div>
              <div class="field-group">
                <label for="edit-machine-cycle">預設洗程（分鐘）</label>
                <input id="edit-machine-cycle" v-model="editCycleMinutes" type="number" min="1" step="1" placeholder="分鐘" @input="clearEditError('cycle')" />
                <p v-if="editErrors.cycle" class="field-error">⚠ {{ editErrors.cycle }}</p>
              </div>
              <div v-if="editActive" class="field-group">
                <label>平面圖位置</label>
                <LayoutGridPicker v-model="editPosition" :machines="editRoomMachines" :current-machine-id="editingItem.id"
                  :current-label="editCode.trim()" :entrance-side="roomOf(editingItem.roomId)?.entranceSide || 'RIGHT'" />
                <p v-if="editErrors.position" class="field-error">⚠ {{ editErrors.position }}</p>
              </div>
            </template>

            <div class="field-group">
              <label id="edit-active-label">狀態</label>
              <div class="status-toggle" role="radiogroup" aria-labelledby="edit-active-label">
                <label class="status-option" :class="{ checked: editActive }">
                  <input v-model="editActive" type="radio" :value="true" name="edit-active" /> 啟用中
                </label>
                <label class="status-option" :class="{ checked: !editActive }">
                  <input v-model="editActive" type="radio" :value="false" name="edit-active" /> 已停用
                </label>
              </div>
              <p v-if="editDisableHint" class="field-hint">{{ editDisableHint }}</p>
            </div>

            <div class="field-group">
              <label for="edit-reason">請填寫變更原因</label>
              <textarea id="edit-reason" v-model="editReason" rows="3" maxlength="500" placeholder="請輸入原因" @input="clearEditError('reason')"></textarea>
              <p v-if="editErrors.reason" class="field-error">⚠ {{ editErrors.reason }}</p>
            </div>

            <p v-if="editSubmitError" class="field-error" role="alert">{{ editSubmitError }}</p>

            <div class="modal-actions">
              <button type="button" class="btn secondary" @click="closeEditModal">取消</button>
              <button type="submit" class="btn">確認</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

  </div>
</template>

<style scoped>
/* ── 樹狀表格：宿舍 › 洗衣間 › 機台，欄位跟其他列表一樣對齊 ── */
.tree-table { margin-top: 8px; font-size: 14px; }
.tree-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 96px 96px 72px 44px;
  align-items: center;
  column-gap: 12px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--line);
  min-height: 44px;
}
.tree-head {
  min-height: 0;
  padding-top: 8px;
  padding-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}
/* 名稱不拆字；空間不夠時，數量換到下一行 */
.cell-name { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; min-width: 0; }
.cell-name .name { white-space: nowrap; }
.cell-name .count { color: var(--muted); font-size: 13px; }
.cell-cycle { color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.cell-edit { display: flex; justify-content: flex-end; }
.muted { color: var(--muted); }

/* 收合按鈕 */
.toggle {
  width: 28px;
  height: 28px;
  flex: none;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--navy);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.toggle:hover { background: var(--sky); }
.toggle .material-symbols-outlined { font-size: 20px; }

/* 三層用縮排和字重區分：宿舍最大、洗衣間次之、機台一般 */
.dorm-row { background: #f5f9fc; }
.dorm-row .name { color: var(--navy); font-size: 16px; font-weight: 700; }
.room-row .cell-name { padding-left: 24px; }
.room-row .name { color: var(--navy); font-weight: 600; }
.machine-row .cell-name { padding-left: 86px; }
.machine-row .name { color: var(--navy); font-weight: 600; }
.machine-row.inactive .name { color: var(--muted); }

/* 新增連結、空的提示跟著它所在的那一層縮排 */
.tree-note { margin: 0; padding: 10px 10px 10px 0; color: var(--muted); font-size: 13px; }
.level-0 { margin-left: 16px; }
.level-1 { margin-left: 40px; }
.level-2 { margin-left: 96px; }

/* 行內新增（宿舍／洗衣間）連結與表單 */
/* 筆數左邊、「＋ 新增宿舍」右邊；按鈕跟帳號管理的「＋ 新增」同一種 */
.tree-summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.add-dorm-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 40px;
  padding: 0 16px 0 12px;
  border: 0;
  border-radius: 10px;
  background: var(--navy);
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.add-dorm-btn .material-symbols-outlined { font-size: 20px; }

/* 新增按鈕：淡灰色文字列，放在那一組的最後一列，跟名稱對齊；滑鼠移上去變深藍 */
.inline-add-link {
  display: block;
  border: 0;
  background: transparent;
  color: var(--muted);
  padding: 9px 0;
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  text-align: left;
}
.inline-add-link:hover, .inline-add-link:focus-visible { color: var(--navy); text-decoration: underline; }

.inline-add-form {
  display: grid;
  gap: 8px;
  margin-top: 8px;
  margin-bottom: 8px;
  max-width: 420px;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  background: #fff;
}

.inline-add-form input {
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 10px;
  font: inherit;
  color: var(--text);
}

.inline-add-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* 圖示按鈕，拿掉外框底色，純圖示 */
.icon-btn .material-symbols-outlined {
  font-size: 17px;
  font-variation-settings: 'FILL' 0, 'wght' 200, 'GRAD' 0, 'opsz' 20;
}

/* Modal */
.modal-form {
  display: grid;
  gap: 16px;
}

.field-group input,
.field-group select,
.field-group textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 10px 12px;
  background: #fff;
  color: var(--text);
  font: inherit;
}

.field-group textarea { resize: vertical; }

.field-group select:disabled {
  background: var(--pale);
  color: var(--muted);
}

.field-error {
  font-size: 13px;
  color: var(--red);
  margin: 0;
}

.btn {
  border: 0;
  border-radius: 10px;
  background: var(--navy);
  color: #fff;
  padding: 10px 16px;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}

.btn.secondary {
  background: var(--sky);
  color: var(--navy);
}

/* 編輯對話框的「狀態：啟用中／已停用」 */
.status-toggle { display: flex; gap: 8px; }
.status-toggle .status-option {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.status-toggle .status-option.checked { border-color: var(--navy); background: var(--sky); color: var(--navy); }
/* 頁面裡的輸入框樣式會把單選鈕撐滿整格，這裡改回原本大小 */
.status-toggle .status-option input { width: auto; height: auto; margin: 0; padding: 0; flex: none; accent-color: var(--navy); }
.field-hint { margin: 0; font-size: 13px; color: #ac4d22; }

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 手機：表頭藏起來；宿舍、洗衣間一行，機台兩行（編號、狀態、編輯／洗程），縮排變小 */
@media (max-width: 700px) {
  .tree-head { display: none; }
  .tree-row { grid-template-columns: minmax(0, 1fr) auto auto; grid-template-areas: "name active edit"; column-gap: 8px; padding: 6px 4px; }
  .tree-row .cell-name { grid-area: name; }
  .tree-row .cell-active { grid-area: active; }
  .tree-row .cell-edit { grid-area: edit; }
  .dorm-row .cell-usage, .dorm-row .cell-cycle,
  .room-row .cell-usage, .room-row .cell-cycle { display: none; }
  .room-row .cell-name { padding-left: 14px; }
  .machine-row {
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    grid-template-areas: "name active usage edit" "cycle cycle cycle cycle";
    row-gap: 2px;
  }
  .machine-row .cell-name { padding-left: 50px; }
  .machine-row .cell-usage { grid-area: usage; }
  .machine-row .cell-cycle { grid-area: cycle; padding-left: 50px; font-size: 13px; }
  .machine-row .cell-cycle::before { content: '洗程 '; }
  .level-0 { margin-left: 10px; }
  .level-1 { margin-left: 24px; }
  .level-2 { margin-left: 54px; }
}
</style>
