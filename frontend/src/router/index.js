import { createRouter, createWebHistory } from 'vue-router'
import StudentLayout from '../layouts/StudentLayout.vue'
import SupervisorLayout from '../layouts/SupervisorLayout.vue'
import AdminLayout from '../layouts/AdminLayout.vue'
import SectionLayout from '../layouts/SectionLayout.vue'

// 管理員三個分組裡的分頁標籤
const adminTabs = {
  overview: [
    { to: '/admin/overview/machines', label: '機台狀態' },
    { to: '/admin/overview/signals', label: '訊號異常' },
  ],
  records: [
    { to: '/admin/records/reports', label: '問題回報' },
    { to: '/admin/records/audits', label: '操作紀錄' },
  ],
  facilities: [
    { to: '/admin/facilities/equipment', label: '設備設定' },
    { to: '/admin/facilities/signal-sources', label: '訊號來源' },
  ],
  // 帳號管理目前只有一個分頁，跟其他分組用同一種外框，之後要加分頁直接加在這裡
  accounts: [
    { to: '/admin/accounts/supervisors', label: '帳號管理' },
  ],
}
import { roleHome, useAuthStore } from '../stores/auth'

const routes = [
  {
    path: '/',
    redirect: '/login',
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: '登入', public: true },
  },
  {
    path: '/register',
    component: () => import('../views/RegisterView.vue'),
    meta: { public: true },
  },
  {
    path: '/verify',
    component: () => import('../views/VerifyView.vue'),
    meta: { public: true },
  },
  {
    path: '/student',
    component: StudentLayout,
    meta: { role: 'STUDENT' },
    redirect: '/student/equipment',
    children: [
      {
        path: 'equipment',
        name: 'student-equipment',
        component: () => import('../views/student/EquipmentView.vue'),
        meta: { title: '設備總覽' },
      },
      {
        path: 'reminders',
        name: 'student-reminders',
        component: () => import('../views/student/RemindersView.vue'),
        meta: { title: '我的提醒' },
      },
      {
        path: 'reports',
        name: 'student-reports',
        component: () => import('../views/student/ReportsView.vue'),
        meta: { title: '問題回報' },
      },
      {
        path: 'reports/new',
        name: 'student-new-report',
        component: () => import('../views/student/NewReportView.vue'),
        meta: { title: '新增問題回報' },
      },
      {
        path: 'account',
        name: 'student-account',
        component: () => import('../views/student/AccountView.vue'),
        meta: { title: '個人設定' },
      },
    ],
  },
  {
    path: '/supervisor',
    component: SupervisorLayout,
    meta: { role: 'SUPERVISOR' },
    redirect: '/supervisor/equipment',
    children: [
      {
        path: 'equipment',
        name: 'supervisor-equipment',
        component: () => import('../views/supervisor/EquipmentView.vue'),
        meta: { title: '設備總覽' },
      },
      {
        path: 'reports',
        name: 'supervisor-reports',
        component: () => import('../views/supervisor/ReportsView.vue'),
        meta: { title: '回報處理' },
      },
      // 之前短暫用過的網址，導回回報處理
      { path: 'reports/list', redirect: '/supervisor/reports' },
      {
        path: 'account',
        name: 'supervisor-account',
        component: () => import('../views/supervisor/AccountView.vue'),
        meta: { title: '個人設定' },
      },
      {
        path: 'stats',
        name: 'supervisor-stats',
        component: () => import('../views/supervisor/StatsView.vue'),
        meta: { title: '宿舍統計' },
      },
    ],
  },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { role: 'ADMIN' },
    redirect: '/admin/facilities',
    children: [
      // 管理員頁面分成三組，每組用上方的分頁標籤切換
      {
        path: 'overview',
        component: SectionLayout,
        props: { title: '狀態總覽', tabs: adminTabs.overview },
        redirect: '/admin/overview/machines',
        children: [
          { path: 'machines', name: 'admin-machine-status', component: () => import('../views/admin/MachineStatusView.vue'), meta: { title: '機台狀態' } },
          { path: 'signals', name: 'admin-signal-errors', component: () => import('../views/admin/SignalErrorsView.vue'), meta: { title: '訊號異常' } },
        ],
      },
      {
        path: 'records',
        component: SectionLayout,
        props: { title: '通報與紀錄', tabs: adminTabs.records },
        redirect: '/admin/records/reports',
        children: [
          { path: 'reports', name: 'admin-reports', component: () => import('../views/admin/OpenReportsView.vue'), meta: { title: '問題回報' } },
          { path: 'audits', name: 'admin-audits', component: () => import('../views/admin/AuditLogView.vue'), meta: { title: '操作紀錄' } },
        ],
      },
      {
        path: 'facilities',
        component: SectionLayout,
        props: { title: '場域與設備管理', tabs: adminTabs.facilities },
        redirect: '/admin/facilities/equipment',
        children: [
          { path: 'equipment', name: 'admin-equipment', component: () => import('../views/admin/EquipmentSettingsView.vue'), meta: { title: '設備設定' } },
          { path: 'signal-sources', name: 'admin-signal-sources', component: () => import('../views/admin/SignalSourcesView.vue'), meta: { title: '訊號來源設定' } },
        ],
      },
      {
        path: 'accounts',
        component: SectionLayout,
        props: { title: '帳號管理', tabs: adminTabs.accounts },
        redirect: '/admin/accounts/supervisors',
        children: [
          { path: 'supervisors', name: 'admin-accounts', component: () => import('../views/admin/AccountsView.vue'), meta: { title: '帳號管理' } },
        ],
      },
      {
        path: 'account',
        name: 'admin-account',
        component: () => import('../views/admin/AccountView.vue'),
        meta: { title: '個人設定' },
      },
      // 舊網址導到新位置，原本的書籤和連結還能用
      { path: 'monitor', redirect: '/admin/overview/machines' },
      { path: 'equipment', redirect: '/admin/facilities/equipment' },
      { path: 'signal-sources', redirect: '/admin/facilities/signal-sources' },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.restore()
  if (to.meta.public) return auth.isLoggedIn && to.path === '/login' ? roleHome[auth.role] : true
  if (!auth.isLoggedIn) return '/login'
  if (to.meta.role && auth.role !== to.meta.role) return roleHome[auth.role]
  return true
})

export default router
