const playlistService = require('../services/playlist')
const queue = require('../services/queue')
const { processNext } = require('./play')

async function handleSave(sock, from, args) {
  if (!args) {
    return sock.sendMessage(from, { text: 'Usage: .save <name>' })
  }

  const current = queue.getCurrent(from)
  const pending = queue.all(from)
  const allItems = []

  if (current) {
    allItems.push({
      video: {
        title: current.title,
        videoId: current.videoId,
        url: current.url,
        thumbnail: current.thumbnail,
      },
    })
  }

  for (const item of pending) {
    allItems.push({
      video: {
        title: item.video.title,
        videoId: item.video.videoId,
        url: item.video.url,
        thumbnail: item.video.thumbnail,
      },
    })
  }

  if (allItems.length === 0) {
    return sock.sendMessage(from, { text: 'Queue is empty.' })
  }

  playlistService.save(from, args, allItems)
  return sock.sendMessage(from, {
    text: `Saved ${allItems.length} songs as "${args}".`,
  })
}

async function handleLoad(sock, from, args) {
  if (!args) {
    return sock.sendMessage(from, { text: 'Usage: .load <name>' })
  }

  const items = playlistService.load(from, args)
  if (!items || items.length === 0) {
    return sock.sendMessage(from, { text: `Playlist "${args}" not found.` })
  }

  let added = 0
  for (const item of items) {
    const entry = item.video ? { video: item.video } : item
    const pos = queue.add(from, entry)
    if (pos === -1) break
    added++
  }

  if (!queue.isProcessing(from)) {
    queue.setProcessing(from, true)
    processNext(sock, from)
  }

  return sock.sendMessage(from, {
    text: `Loaded ${added} songs from "${args}".`,
  })
}

async function handleList(sock, from) {
  const names = playlistService.list(from)
  if (names.length === 0) {
    return sock.sendMessage(from, { text: 'No saved playlists.' })
  }

  return sock.sendMessage(from, {
    text: `Saved playlists:\n${names.map((n) => `  ${n}`).join('\n')}`,
  })
}

async function handleDelete(sock, from, args) {
  if (!args) {
    return sock.sendMessage(from, { text: 'Usage: .delete <name>' })
  }

  if (playlistService.remove(from, args)) {
    return sock.sendMessage(from, { text: `Deleted "${args}".` })
  }
  return sock.sendMessage(from, { text: `Playlist "${args}" not found.` })
}

module.exports = { handleSave, handleLoad, handleList, handleDelete }
