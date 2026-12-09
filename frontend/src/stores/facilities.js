import { defineStore } from 'pinia'
import http from '../api/http'

export const useFacilitiesStore = defineStore('facilities', {
  state: () => ({ dormitories: [], rooms: [], machines: [], error: '' }),
  actions: {
    async load() {
      this.error = ''
      try {
        const { data } = await http.get('/api/admin/facilities')
        this.dormitories = data.dormitories
        this.rooms = data.rooms
        this.machines = data.machines
      } catch {
        this.error = '無法取得設備設定'
      }
    },
    async create(type, payload) {
      await http.post(`/api/admin/facilities/${type}`, payload)
      await this.load()
    },
    async update(type, id, payload) {
      const reason = typeof payload.reason === 'string' ? payload.reason.trim() : ''
      if (!reason) throw new Error('需要填寫原因')
      await http.put(`/api/admin/facilities/${type}/${id}`, { ...payload, reason })
      await this.load()
    },
    addDormitory(name) { return this.create('dormitories', { name }) },
    updateDormitory(id, payload) { return this.update('dormitories', id, payload) },
    setDormitoryActive(id, isActive, reason) { return this.update('dormitories', id, { isActive, reason }) },
    addRoom(dormitoryId, name, location) { return this.create('rooms', { dormitoryId, name, location }) },
    updateRoom(id, payload) { return this.update('rooms', id, payload) },
    setRoomActive(id, isActive, reason) { return this.update('rooms', id, { isActive, reason }) },
    addMachine(roomId, code, defaultCycleSeconds, layoutX, layoutY) { return this.create('machines', { roomId, code, defaultCycleSeconds, layoutX, layoutY }) },
    updateMachine(id, payload) { return this.update('machines', id, payload) },
    setMachineActive(id, isActive, reason) { return this.update('machines', id, { isActive, reason }) },
  },
})
