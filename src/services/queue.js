const config = require('../config')

class QueueManager {
  constructor() {
    this._queues = new Map()
    this._processing = new Map()
    this._skipRequested = new Map()
    this._current = new Map()
    this._loop = new Map()
  }

  get activeChatCount() {
    const chats = new Set()
    for (const [id, q] of this._queues) {
      if (q.length > 0) chats.add(id)
    }
    for (const [id, v] of this._current) {
      if (v) chats.add(id)
    }
    return chats.size
  }

  get pendingCount() {
    let count = 0
    for (const q of this._queues.values()) {
      count += q.length
    }
    return count
  }

  add(chatId, item) {
    if (!this._queues.has(chatId)) {
      this._queues.set(chatId, [])
    }
    const q = this._queues.get(chatId)
    if (q.length >= config.MAX_QUEUE_PER_CHAT) {
      return -1
    }
    q.push(item)
    return q.length
  }

  addToFront(chatId, item) {
    if (!this._queues.has(chatId)) {
      this._queues.set(chatId, [])
    }
    this._queues.get(chatId).unshift(item)
  }

  next(chatId) {
    const q = this._queues.get(chatId)
    if (!q || q.length === 0) return null
    return q.shift()
  }

  all(chatId) {
    return this._queues.get(chatId) || []
  }

  clear(chatId) {
    this._queues.set(chatId, [])
    this._processing.set(chatId, false)
    this._skipRequested.set(chatId, false)
    this._current.delete(chatId)
  }

  shuffle(chatId) {
    const q = this._queues.get(chatId)
    if (!q || q.length < 2) return false
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[q[i], q[j]] = [q[j], q[i]]
    }
    return true
  }

  remove(chatId, position) {
    const q = this._queues.get(chatId)
    if (!q || position < 1 || position > q.length) return false
    q.splice(position - 1, 1)
    return true
  }

  move(chatId, fromPos, toPos) {
    const q = this._queues.get(chatId)
    if (!q || fromPos < 1 || fromPos > q.length || toPos < 1 || toPos > q.length) {
      return false
    }
    const [item] = q.splice(fromPos - 1, 1)
    q.splice(toPos - 1, 0, item)
    return true
  }

  setLoop(chatId, mode) {
    this._loop.set(chatId, mode)
  }

  getLoop(chatId) {
    return this._loop.get(chatId) || 'none'
  }

  setCurrent(chatId, video) {
    this._current.set(chatId, video)
  }

  getCurrent(chatId) {
    return this._current.get(chatId) || null
  }

  isProcessing(chatId) {
    return this._processing.get(chatId) || false
  }

  setProcessing(chatId, val) {
    this._processing.set(chatId, val)
  }

  isSkipRequested(chatId) {
    return this._skipRequested.get(chatId) || false
  }

  requestSkip(chatId) {
    this._skipRequested.set(chatId, true)
  }

  clearSkip(chatId) {
    this._skipRequested.set(chatId, false)
  }
}

module.exports = new QueueManager()
