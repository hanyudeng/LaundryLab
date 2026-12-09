<script setup>
import { ref, onMounted } from 'vue'
import ListEmpty from '../../components/ListEmpty.vue'
import ListPager from '../../components/ListPager.vue'
import { useListFilter } from '../../composables/useListFilter'
import { useAccountsStore } from '../../stores/accounts'
import { useFacilitiesStore } from '../../stores/facilities'

const accountsStore = useAccountsStore()
const facilitiesStore = useFacilitiesStore()
onMounted(() => { accountsStore.load(); facilitiesStore.load() })
const actionError = ref('')

function dormitoryName(id) {
  const dormitory = facilitiesStore.dormitories.find((d) => d.id === id)
  return dormitory ? dormitory.name : ''
}

function dormitoryNamesOf(supervisor) {
  return supervisor.dormitoryIds.map(dormitoryName).filter(Boolean)
}

// 只列舍監（學生不列出來：人數多，也不需要讓管理員瀏覽全校學生的信箱）。
// 可依負責宿舍篩選、用信箱搜尋，一頁 10 筆
const supervisorList = useListFilter(() => accountsStore.supervisors, { dorm: '', q: '' },
  (s, f) => {
    if (f.dorm === 'none' && s.dormitoryIds.length) return false
    if (f.dorm && f.dorm !== 'none' && !s.dormitoryIds.includes(Number(f.dorm))) return false
    const keyword = f.q.trim().toLowerCase()
    return !keyword || s.email.toLowerCase().includes(keyword)
  })

// ------- 新增 -------

const showAddModal = ref(false)
const newEmail = ref('')
const newDormitoryIds = ref([])
const newReason = ref('')
const addErrors = ref({}) // 每個欄位各自的錯誤：email、reason
const addSubmitError = ref('')

function openAddModal() {
  newEmail.value = ''
  newDormitoryIds.value = []
  newReason.value = ''
  addErrors.value = {}
  addSubmitError.value = ''
  showAddModal.value = true
}

function closeAddModal() {
  showAddModal.value = false
}

function clearAddError(field) {
  const { [field]: _removed, ...rest } = addErrors.value
  addErrors.value = rest
}

function toggleNewDormitory(id) {
  const index = newDormitoryIds.value.indexOf(id)
  if (index === -1) newDormitoryIds.value.push(id)
  else newDormitoryIds.value.splice(index, 1)
}

async function submitAdd() {
  const email = newEmail.value.trim().toLowerCase()
  const errors = {}
  if (!email) errors.email = '請填寫學校信箱'
  else if (accountsStore.supervisors.some((s) => s.email.toLowerCase() === email)) errors.email = '已有該使用者'
  if (!newReason.value.trim()) errors.reason = '請填寫升任與指派原因'
  addErrors.value = errors
  addSubmitError.value = ''
  if (Object.keys(errors).length) return

  try {
    await accountsStore.addSupervisor(email, newDormitoryIds.value, newReason.value)
  } catch (error) {
    // 沒有 response 代表是送出前在前端找不到帳號或不是學生，錯誤顯示在信箱欄位
    if (error.response) addSubmitError.value = '新增失敗，請稍後再試'
    else addErrors.value = { email: error.message }
    return
  }
  closeAddModal()
}

// ------- 編輯宿舍指派 -------

const editingSupervisor = ref(null)
const editDormitoryIds = ref([])
const editReason = ref('')
const editReasonError = ref('')
const editSubmitError = ref('')

function openEditModal(supervisor) {
  editingSupervisor.value = supervisor
  editDormitoryIds.value = [...supervisor.dormitoryIds]
  editReason.value = ''
  editReasonError.value = ''
  editSubmitError.value = ''
}

function closeEditModal() {
  editingSupervisor.value = null
}

function toggleEditDormitory(id) {
  const index = editDormitoryIds.value.indexOf(id)
  if (index === -1) editDormitoryIds.value.push(id)
  else editDormitoryIds.value.splice(index, 1)
}

async function submitEdit() {
  editReasonError.value = editReason.value.trim() ? '' : '請填寫宿舍指派變更原因'
  editSubmitError.value = ''
  if (editReasonError.value) return
  try { await accountsStore.updateSupervisorDormitories(editingSupervisor.value.id, editDormitoryIds.value, editReason.value) }
  catch { editSubmitError.value = '更新指派失敗，請稍後再試'; return }
  closeEditModal()
}

// ------- 移除 -------

const removingSupervisor = ref(null)
const removeReason = ref('')
const removeReasonError = ref('')
const removeSubmitError = ref('')

function openRemoveConfirm(supervisor) {
  removingSupervisor.value = supervisor
  removeReason.value = ''
  removeReasonError.value = ''
  removeSubmitError.value = ''
}

function closeRemoveConfirm() {
  removingSupervisor.value = null
}

async function confirmRemove() {
  removeReasonError.value = removeReason.value.trim() ? '' : '請填寫移除舍監原因'
  removeSubmitError.value = ''
  if (removeReasonError.value) return
  try { await accountsStore.removeSupervisor(removingSupervisor.value.id, removeReason.value) }
  catch { removeSubmitError.value = '移除舍監失敗，請稍後再試'; return }
  closeRemoveConfirm()
}
</script>

<template>
  <div class="settings-view">
    <p v-if="accountsStore.error || facilitiesStore.error || actionError" role="alert">{{ accountsStore.error || facilitiesStore.error || actionError }}</p>

    <section class="data-panel">
      <div class="filter-row">
        <label>負責宿舍
          <select v-model="supervisorList.dorm">
            <option value="">全部宿舍</option>
            <option v-for="d in facilitiesStore.dormitories" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
            <option value="none">尚未指派</option>
          </select>
        </label>
        <label>搜尋信箱
          <input v-model="supervisorList.q" type="search" placeholder="輸入信箱或學號" />
        </label>
      </div>
      <!-- 筆數左邊、「＋ 新增舍監」右邊，跟設備設定的「＋ 新增宿舍」同一個位置 -->
      <div class="list-summary">
        <p class="result-count">共 {{ supervisorList.filtered.length }} 位舍監</p>
        <button type="button" class="add-btn" @click="openAddModal">
          <span class="material-symbols-outlined">add</span>
          新增舍監
        </button>
      </div>
      <!-- 列表區固定至少 10 筆的高度，篩選結果變多變少時卡片不會跳動 -->
      <div class="list-area supervisor-area">
        <ListEmpty v-if="accountsStore.supervisors.length === 0">目前沒有宿舍管理員</ListEmpty>
        <ListEmpty v-else-if="supervisorList.filtered.length === 0">沒有符合條件的舍監</ListEmpty>
        <table v-else class="data-table supervisor-table">
          <thead>
            <tr><th scope="col">帳號</th><th scope="col">信箱</th><th scope="col">負責宿舍</th><th scope="col"><span class="sr-only">操作</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="s in supervisorList.paged" :key="s.id">
              <td class="col-account">{{ s.email.split('@')[0] }}</td>
              <td class="col-email">{{ s.email }}</td>
              <td class="col-dorms">
                <div class="dormitory-chips">
                  <span v-for="name in dormitoryNamesOf(s)" :key="name" class="chip-static">{{ name }}</span>
                  <span v-if="dormitoryNamesOf(s).length === 0" class="empty-hint">尚未指派宿舍</span>
                </div>
              </td>
              <td class="col-actions">
                <div class="row-actions">
                  <button type="button" class="icon-btn" :aria-label="`編輯 ${s.email} 負責的宿舍`" @click="openEditModal(s)">
                    <span class="material-symbols-outlined">edit</span>
                  </button>
                  <button type="button" class="remove-link" @click="openRemoveConfirm(s)">移除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ListPager v-model:page="supervisorList.page" :page-count="supervisorList.pageCount" label="舍監分頁" />
    </section>

    <!-- 新增 Modal -->
    <Teleport to="body">
      <div v-if="showAddModal" class="modal-overlay" @click.self="closeAddModal">
        <div class="modal-card">
          <div class="modal-head">
            <h2>新增宿舍管理員</h2>
            <button type="button" class="icon-btn" aria-label="關閉" @click="closeAddModal">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <form class="modal-form" novalidate @submit.prevent="submitAdd">
            <div class="field-group">
              <label for="add-supervisor-email">學校信箱</label>
              <input id="add-supervisor-email" v-model="newEmail" type="email" placeholder="學號@o365.fcu.edu.tw" @input="clearAddError('email')" />
              <p v-if="addErrors.email" class="field-error">⚠ {{ addErrors.email }}</p>
            </div>

            <div class="field-group">
              <label>管理的宿舍（選填，之後也可以再編輯）</label>
              <div class="dormitory-check-list">
                <label v-for="d in facilitiesStore.dormitories" :key="d.id" class="dormitory-check-item">
                  <input
                    type="checkbox"
                    :checked="newDormitoryIds.includes(d.id)"
                    @change="toggleNewDormitory(d.id)"
                  />
                  {{ d.name }}
                </label>
              </div>
            </div>

            <div class="field-group">
              <label for="add-supervisor-reason">請填寫升任與指派原因</label>
              <textarea id="add-supervisor-reason" v-model="newReason" rows="3" maxlength="500" placeholder="請輸入原因" @input="clearAddError('reason')"></textarea>
              <p v-if="addErrors.reason" class="field-error">⚠ {{ addErrors.reason }}</p>
            </div>

            <p v-if="addSubmitError" class="field-error" role="alert">{{ addSubmitError }}</p>

            <div class="modal-actions">
              <button type="button" class="btn secondary" @click="closeAddModal">取消</button>
              <button type="submit" class="btn">確認</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- 編輯宿舍指派 Modal -->
    <Teleport to="body">
      <div v-if="editingSupervisor" class="modal-overlay" @click.self="closeEditModal">
        <div class="modal-card">
          <div class="modal-head">
            <h2>編輯宿舍指派</h2>
            <button type="button" class="icon-btn" aria-label="關閉" @click="closeEditModal">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <div class="modal-form">
            <p class="editing-email">{{ editingSupervisor.email }}</p>

            <div class="field-group">
              <label>管理的宿舍</label>
              <div class="dormitory-check-list">
                <label v-for="d in facilitiesStore.dormitories" :key="d.id" class="dormitory-check-item">
                  <input
                    type="checkbox"
                    :checked="editDormitoryIds.includes(d.id)"
                    @change="toggleEditDormitory(d.id)"
                  />
                  {{ d.name }}
                </label>
              </div>
            </div>

            <div class="field-group">
              <label for="edit-supervisor-reason">請填寫宿舍指派變更原因</label>
              <textarea id="edit-supervisor-reason" v-model="editReason" rows="3" maxlength="500" placeholder="請輸入原因" @input="editReasonError = ''"></textarea>
              <p v-if="editReasonError" class="field-error">⚠ {{ editReasonError }}</p>
            </div>

            <p v-if="editSubmitError" class="field-error" role="alert">{{ editSubmitError }}</p>

            <div class="modal-actions">
              <button type="button" class="btn secondary" @click="closeEditModal">取消</button>
              <button type="button" class="btn" @click="submitEdit">確認</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 移除確認 Modal -->
    <Teleport to="body">
      <div v-if="removingSupervisor" class="modal-overlay" @click.self="closeRemoveConfirm">
        <div class="modal-card">
          <div class="modal-head">
            <h2>移除宿舍管理員</h2>
            <button type="button" class="icon-btn" aria-label="關閉" @click="closeRemoveConfirm">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <p class="batch-confirm-intro">
            確定要移除「{{ removingSupervisor.email }}」嗎？移除後他管理的宿舍指派也會一併取消。
          </p>

          <div class="field-group">
            <label for="remove-supervisor-reason">請填寫移除舍監原因</label>
            <textarea id="remove-supervisor-reason" v-model="removeReason" rows="3" maxlength="500" placeholder="請輸入原因" @input="removeReasonError = ''"></textarea>
            <p v-if="removeReasonError" class="field-error">⚠ {{ removeReasonError }}</p>
          </div>

          <p v-if="removeSubmitError" class="field-error" role="alert">{{ removeSubmitError }}</p>

          <div class="modal-actions">
            <button type="button" class="btn secondary" @click="closeRemoveConfirm">取消</button>
            <button type="button" class="btn disable" @click="confirmRemove">確認移除</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.list-summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }

.add-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  border: 0;
  background: var(--navy);
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}

.dormitory-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chip-static {
  font-size: 12px;
  font-weight: 600;
  color: var(--navy);
  background: var(--sky);
  border-radius: 999px;
  padding: 3px 10px;
}

.empty-hint {
  font-size: 13px;
  color: var(--muted);
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

.icon-btn .material-symbols-outlined {
  font-size: 17px;
  font-variation-settings: 'FILL' 0, 'wght' 200, 'GRAD' 0, 'opsz' 20;
}

/* 舍監表格；每行有按鈕比較高，十行要留的高度也比較多 */
.supervisor-area { min-height: 613px; }
.supervisor-table .col-account { color: var(--navy); font-weight: 700; white-space: nowrap; }
.supervisor-table .col-email { color: var(--muted); overflow-wrap: anywhere; }
.supervisor-table td { vertical-align: middle; }
.supervisor-table .col-actions { width: 1%; white-space: nowrap; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
/* 手機三行：「帳號 · 操作」／「信箱」／「負責宿舍」 */
@media (max-width: 700px) {
  .supervisor-area { min-height: 0; } /* 手機不固定：有幾筆就多高，不留空白 */
  .supervisor-table tr { grid-template-columns: 1fr auto; grid-template-areas: "account actions" "email actions" "dorms dorms"; align-items: center; }
  .supervisor-table .col-account { grid-area: account; }
  .supervisor-table .col-email { grid-area: email; font-size: 13px; }
  .supervisor-table .col-dorms { grid-area: dorms; padding-top: 4px; }
  .supervisor-table .col-actions { grid-area: actions; width: auto; }
}

.remove-link {
  border: 0;
  background: transparent;
  color: var(--red);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  padding: 0 6px;
}

/* Modal */
.modal-form {
  display: grid;
  gap: 16px;
}

.editing-email {
  font-size: 14px;
  font-weight: 600;
  color: var(--navy);
  margin: 0;
}

.field-group > input,
.field-group > textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 10px 12px;
  background: #fff;
  color: var(--text);
  font: inherit;
}

.field-group > textarea {
  resize: vertical;
}

.field-error {
  font-size: 13px;
  color: var(--red);
  margin: 0;
}

.dormitory-check-list {
  display: grid;
  gap: 8px;
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 10px 12px;
  max-height: 180px;
  overflow-y: auto;
}

.dormitory-check-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text);
  cursor: pointer;
}

.batch-confirm-intro {
  font-size: 14px;
  color: var(--text);
  margin: 0 0 16px;
}

/* 沒有包在表單裡的對話框（移除舍監），欄位、錯誤訊息和按鈕之間補上間距 */
.modal-card > .field-error { margin-top: 8px; }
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

.btn.disable {
  background: var(--navy);
  color: #fff;
}
</style>
