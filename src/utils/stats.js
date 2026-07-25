const startTime = Date.now()
let connected = false
let _songsPlayed = 0

function recordPlay() {
  _songsPlayed++
}

function formatUptime() {
  const seconds = Math.floor((Date.now() - startTime) / 1000)
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function getStatus(queue) {
  return {
    uptime: formatUptime(),
    songsPlayed: _songsPlayed,
    activeChats: queue.activeChatCount,
    pendingSongs: queue.pendingCount,
    connected,
  }
}

function setConnected(val) {
  connected = val
}

module.exports = { recordPlay, getStatus, setConnected }
