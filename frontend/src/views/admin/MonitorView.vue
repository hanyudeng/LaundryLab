<script setup>
import { computed, onMounted, ref } from 'vue'
import http from '../../api/http'

const data = ref({ machines: [], signals: [], reports: [], audits: [] })
const error = ref('')
const loading = ref(false)
const selectedDormitory = ref('')
const selectedRoom = ref('')
const dormitories = computed(() => [...new Map(data.value.machines.map(m => [m.dormitoryId, { id: m.dormitoryId, name: m.dormitory }])).values()])
const rooms = computed(() => [...new Map(data.value.machines.filter(m => String(m.dormitoryId) === selectedDormitory.value).map(m => [m.roomId, { id: m.roomId, name: m.room }])).values()])
const selectedMachines = computed(() => data.value.machines.filter(m => String(m.dormitoryId) === selectedDormitory.value && String(m.roomId) === selectedRoom.value))
async function load() {
  loading.value = true
  try {
    data.value = (await http.get('/api/admin/monitor')).data
    error.value = ''
  } catch { error.value = '無法取得運作監看資料' }
  finally { loading.value = false }
}
function time(value) {
  if (!value) return '尚無紀錄'
  const text = typeof value === 'string' && !value.endsWith('Z') ? `${value}Z` : value
  return new Date(text).toLocaleString('zh-TW', { hour12: false })
}
const signalTypeLabels = { START: '開始洗程', COMPLETE: '結束洗程', FAULT: '設備故障訊號' }
const signalReasonLabels = {
  NO_ACTIVE_CYCLE: '目前沒有進行中的洗程，無法結束',
  CYCLE_ALREADY_ACTIVE: '已有進行中的洗程，不能重複開始',
  SOURCE_MISMATCH: '訊號來源與機台設定不符',
  MACHINE_DISABLED: '機台已停用，未接受訊號',
  OPEN_ISSUE_REPORT: '機台有未結案回報，不能開始新洗程',
  MACHINE_IN_MAINTENANCE: '機台維修中，不能開始新洗程',
}
const auditActionLabels = {
  CHANGE_ROLE: '變更使用者角色',
  ASSIGN: '指派舍監管理宿舍',
  UNASSIGN: '取消舍監的宿舍指派',
  MAINTENANCE_STATUS: '變更機台維修狀態',
  CHANGE_SIGNAL_SOURCE: '變更機台訊號來源',
  CREATE_FACILITY: '新增宿舍、洗衣間或機台',
  UPDATE_FACILITY: '修改宿舍、洗衣間或機台設定',
}
const targetTypeLabels = {
  MACHINE: '機台', USER: '使用者', DORM_SUPERVISOR_ASSIGNMENT: '宿舍指派',
  DORMITORIES: '宿舍', ROOMS: '洗衣間', MACHINES: '機台',
}
function state(machine) {
  if (!machine.active) return '已停用'
  if (machine.managementStatus === 'MAINTENANCE') return '維修中'
  if (Number(machine.openReports) > 0) return '待檢查'
  if (machine.cycleStatus) return '使用中'
  return '可用'
}
</script>

<template>
  <div class="monitor-view">
    <div class="heading"><div><h1>運作監看</h1><p>查看機台、訊號異常、回報與操作紀錄</p></div><button type="button" @click="load">重新整理</button></div>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="loading" role="status">載入中…</p>
    <section class="panel">
      <h2>機台狀態</h2>
      <p class="note">最後訊號是最近收到的事件；沒有心跳訊號時，不能單靠時間判定設備已斷線。</p>
      <div class="location-filters">
        <label>宿舍
          <select v-model="selectedDormitory" @change="selectedRoom = ''">
            <option value="">請選擇宿舍</option>
            <option v-for="d in dormitories" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          </select>
        </label>
        <label>樓層／洗衣間
          <select v-model="selectedRoom" :disabled="!selectedDormitory">
            <option value="">請選擇樓層／洗衣間</option>
            <option v-for="r in rooms" :key="r.id" :value="String(r.id)">{{ r.name }}</option>
          </select>
        </label>
      </div>
      <p v-if="!selectedRoom" class="note">選擇宿舍及樓層後，可展開查看該洗衣間的機台。</p>
      <details v-else class="machine-details" :key="selectedRoom">
        <summary>{{ selectedMachines[0]?.dormitory }}／{{ selectedMachines[0]?.room }} · {{ selectedMachines.length }} 台機台</summary>
        <div class="cards"><article v-for="m in selectedMachines" :key="m.id" class="card">
          <strong>{{ m.code }} · {{ state(m) }}</strong>
          <span>最後訊號：{{ time(m.lastSignalAt) }}</span><span>未結案回報：{{ m.openReports }}</span>
        </article></div>
      </details>
    </section>
    <section class="panel"><h2>訊號異常</h2><p v-if="!data.signals.length">目前沒有紀錄</p>
      <div v-for="s in data.signals" :key="s.eventId" class="entry"><strong>{{ s.code }} · {{ s.type }}（{{ signalTypeLabels[s.type] || '其他訊號' }}）</strong><span>{{ s.reason }}（{{ signalReasonLabels[s.reason] || '其他拒絕原因' }}） · {{ time(s.receivedAt) }}</span></div>
    </section>
    <section class="panel"><h2>未結案回報與維修</h2><p v-if="!data.reports.length">目前沒有未結案回報</p>
      <div v-for="r in data.reports" :key="r.id" class="entry"><strong>#{{ r.id }} · {{ r.code }} · {{ r.status }}</strong><span>{{ r.description }}</span><span>處理者：{{ r.handler || '尚未指派' }} · {{ time(r.createdAt) }}</span><img v-if="r.hasPhoto" class="photo" :src="`/api/reports/${r.id}/photo`" alt="回報照片" /></div>
    </section>
    <section class="panel"><h2>最近人工操作</h2><p v-if="!data.audits.length">目前沒有紀錄</p>
      <div v-for="a in data.audits" :key="a.id" class="entry"><strong>{{ a.action }}（{{ auditActionLabels[a.action] || '其他操作' }}）</strong><span>{{ a.targetType }}（{{ targetTypeLabels[a.targetType] || '其他對象' }}） #{{ a.targetId }}</span><span>{{ a.actor }} · {{ time(a.createdAt) }}</span><span>原因：{{ a.reason || '未填寫' }}</span></div>
    </section>
  </div>
</template>

<style scoped>
.monitor-view { min-width: 0; display: grid; gap: 18px; }
.heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
h1 { color: var(--navy); font-size: 25px; margin: 0; }
h2 { color: var(--navy); font-size: 18px; margin: 0 0 12px; }
p { color: var(--muted); margin: 4px 0; }
button { border: 1px solid var(--line); border-radius: 10px; background: white; padding: 10px 14px; cursor: pointer; white-space: nowrap; }
.panel { background: white; border: 1px solid var(--line); border-radius: 14px; padding: 18px; min-width: 0; }
.note { font-size: 13px; margin-bottom: 12px; }
.location-filters { display: flex; flex-wrap: wrap; gap: 12px; margin: 14px 0; }
.location-filters label { display: grid; gap: 6px; min-width: min(100%, 210px); color: var(--text); font-size: 13px; font-weight: 600; }
.location-filters select { width: 100%; padding: 10px; border: 1px solid var(--line); border-radius: 9px; background: white; color: var(--text); font: inherit; }
.machine-details { margin-top: 12px; }
.machine-details summary { cursor: pointer; padding: 12px; background: var(--sky); border-radius: 9px; color: var(--navy); font-weight: 700; }
.machine-details .cards { margin-top: 12px; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.card, .entry { display: grid; gap: 5px; padding: 12px; border: 1px solid var(--line); border-radius: 10px; margin-top: 8px; overflow-wrap: anywhere; }
.card span, .entry span { color: var(--muted); font-size: 13px; }
.photo { display: block; max-width: 100%; max-height: 220px; object-fit: contain; }
</style>
