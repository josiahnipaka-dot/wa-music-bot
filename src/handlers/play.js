const fs = require('fs')
const youtube = require('../services/youtube')
const queue = require('../services/queue')
const lyricsService = require('../services/lyrics')
const stats = require('../utils/stats')

async function processNext(sock, from) {
  const loop = queue.getLoop(from)
  let item

  if (loop === 'one' && queue.getCurrent(from)) {
    item = { video: queue.getCurrent(from) }
  } else {
    item = queue.next(from)
  }

  if (!item) {
    queue.setProcessing(from, false)
    return
  }

  const { video } = item
  queue.setCurrent(from, video)

  await sock.sendMessage(from, {
    text: `Now playing: *${video.title}*`,
  })

  try {
    const file = await youtube.download(video, from)

    if (queue.isSkipRequested(from)) {
      queue.clearSkip(from)
      youtube.cleanup(file)
      return processNext(sock, from)
    }

    await sock.sendMessage(from, {
      audio: fs.readFileSync(file),
      mimetype: 'audio/mpeg',
      contextInfo: {
        externalAdReply: {
          title: video.title,
          body: 'Music Bot',
          thumbnailUrl: video.thumbnail,
          mediaType: 1,
          renderLargerThumbnail: true,
          sourceUrl: video.url,
        },
      },
    })

    youtube.cleanup(file)
    stats.recordPlay()

    lyricsService.getLyrics(video.title, video.author?.name).then((lyrics) => {
      if (lyrics) {
        const truncated =
          lyrics.length > 4000 ? lyrics.substring(0, 4000) + '...' : lyrics
        sock
          .sendMessage(from, { text: `*${video.title}*\n\n${truncated}` })
          .catch(() => {})
      }
    }).catch(() => {})
  } catch (err) {
    if (err.message === 'Cancelled') return
    console.error(err)
    await sock.sendMessage(from, {
      text: `Failed to download: ${video.title}`,
    })
  }

  if (loop === 'all') {
    queue.add(from, { video })
  } else if (loop === 'one') {
    queue.addToFront(from, { video })
  }

  processNext(sock, from)
}

async function handlePlay(sock, from, args) {
  if (!args) {
    return sock.sendMessage(from, { text: 'Usage: .play <song name or URL>' })
  }

  if (args.includes('playlist') || args.includes('list=')) {
    try {
      const videos = await youtube.searchPlaylist(args)
      if (videos.length === 0) {
        return sock.sendMessage(from, { text: 'No videos found in playlist.' })
      }

      let added = 0
      for (const v of videos) {
        const pos = queue.add(from, { video: v })
        if (pos === -1) break
        added++
      }

      if (!queue.isProcessing(from)) {
        queue.setProcessing(from, true)
        processNext(sock, from)
      }

      return sock.sendMessage(from, {
        text: `Added ${added} songs from playlist.`,
      })
    } catch (err) {
      console.error(err)
      return sock.sendMessage(from, { text: 'Failed to fetch playlist.' })
    }
  }

  await sock.sendMessage(from, { text: 'Searching...' })

  const video = await youtube.search(args)
  if (!video) {
    return sock.sendMessage(from, { text: 'Song not found.' })
  }

  const pos = queue.add(from, { video })
  if (pos === -1) {
    return sock.sendMessage(from, { text: 'Queue limit reached (50).' })
  }

  if (pos > 1) {
    return sock.sendMessage(from, {
      text: `Added *${video.title}* (position #${pos})`,
    })
  }

  queue.setProcessing(from, true)
  processNext(sock, from)
}

async function handleShow(sock, from, args) {
  if (!args) {
    return sock.sendMessage(from, { text: 'Usage: .show <song name>' })
  }

  await sock.sendMessage(from, { text: 'Searching...' })

  const video = await youtube.search(args)
  if (!video) {
    return sock.sendMessage(from, { text: 'Video not found.' })
  }

  await sock.sendMessage(from, {
    text: `Downloading: *${video.title}*`,
  })

  try {
    const file = await youtube.downloadVideo(video, from)

    await sock.sendMessage(from, {
      video: fs.readFileSync(file),
      mimetype: 'video/mp4',
      caption: video.title,
      contextInfo: {
        externalAdReply: {
          title: video.title,
          body: 'Music Bot',
          thumbnailUrl: video.thumbnail,
          mediaType: 1,
          renderLargerThumbnail: true,
          sourceUrl: video.url,
        },
      },
    })

    youtube.cleanup(file)
  } catch (err) {
    if (err.message === 'Cancelled') return
    console.error(err)
    await sock.sendMessage(from, {
      text: `Failed to download: ${video.title}`,
    })
  }
}

async function handleSkip(sock, from) {
  if (!queue.isProcessing(from)) {
    return sock.sendMessage(from, { text: 'Nothing is playing.' })
  }

  youtube.cancel(from, 'audio')
  queue.requestSkip(from)
  return sock.sendMessage(from, { text: 'Skipped.' })
}

async function handleStop(sock, from) {
  youtube.cancel(from)
  queue.clear(from)
  return sock.sendMessage(from, { text: 'Queue cleared.' })
}

async function handleQueue(sock, from) {
  const q = queue.all(from)
  const current = queue.getCurrent(from)

  let text = ''
  if (current) {
    text += `Now playing: *${current.title}*\n\n`
  }

  if (q.length === 0) {
    text += 'Queue is empty.'
  } else {
    const list = q
      .map((item, i) => `${i + 1}. ${item.video.title}`)
      .join('\n')
    text += `Queue (${q.length}):\n${list}`
  }

  const loop = queue.getLoop(from)
  if (loop !== 'none') {
    text += `\n\nLoop: ${loop}`
  }

  return sock.sendMessage(from, { text })
}

async function handleNowPlaying(sock, from) {
  const current = queue.getCurrent(from)
  if (!current) {
    return sock.sendMessage(from, { text: 'Nothing is playing.' })
  }

  return sock.sendMessage(from, {
    text: `Now playing: *${current.title}*\n\nLoop: ${queue.getLoop(from)}`,
  })
}

async function handleShuffle(sock, from) {
  if (queue.shuffle(from)) {
    return sock.sendMessage(from, { text: 'Queue shuffled.' })
  }
  return sock.sendMessage(from, { text: 'Not enough songs to shuffle.' })
}

async function handleLoop(sock, from, args) {
  const valid = ['none', 'one', 'all']
  if (!args || !valid.includes(args)) {
    const current = queue.getLoop(from)
    return sock.sendMessage(from, {
      text: `Current loop: ${current}\nUsage: .loop none|one|all`,
    })
  }

  queue.setLoop(from, args)
  return sock.sendMessage(from, { text: `Loop set to: ${args}` })
}

async function handleRemove(sock, from, args) {
  const pos = parseInt(args, 10)
  if (isNaN(pos) || pos < 1) {
    return sock.sendMessage(from, { text: 'Usage: .remove <position>' })
  }

  if (queue.remove(from, pos)) {
    return sock.sendMessage(from, { text: `Removed position #${pos}.` })
  }
  return sock.sendMessage(from, { text: 'Invalid position.' })
}

async function handleMove(sock, from, args) {
  const parts = args.split(/\s+/)
  const fromPos = parseInt(parts[0], 10)
  const toPos = parseInt(parts[1], 10)

  if (isNaN(fromPos) || isNaN(toPos)) {
    return sock.sendMessage(from, { text: 'Usage: .move <from> <to>' })
  }

  if (queue.move(from, fromPos, toPos)) {
    return sock.sendMessage(from, {
      text: `Moved #${fromPos} to #${toPos}.`,
    })
  }
  return sock.sendMessage(from, { text: 'Invalid positions.' })
}

async function handleLyrics(sock, from) {
  const current = queue.getCurrent(from)
  if (!current) {
    return sock.sendMessage(from, { text: 'Nothing is playing.' })
  }

  await sock.sendMessage(from, { text: 'Searching for lyrics...' })

  const lyrics = await lyricsService.getLyrics(
    current.title,
    current.author?.name
  )
  if (!lyrics) {
    return sock.sendMessage(from, { text: 'Lyrics not found.' })
  }

  const truncated =
    lyrics.length > 4000 ? lyrics.substring(0, 4000) + '...' : lyrics

  return sock.sendMessage(from, {
    text: `*${current.title}*\n\n${truncated}`,
  })
}

async function handleStatus(sock, from) {
  const s = stats.getStatus(queue)
  return sock.sendMessage(from, {
    text:
      `Bot Status\n\n` +
      `Uptime: ${s.uptime}\n` +
      `Connection: ${s.connected ? 'Connected' : 'Disconnected'}\n` +
      `Songs played: ${s.songsPlayed}\n` +
      `Active chats: ${s.activeChats}\n` +
      `Queued songs: ${s.pendingSongs}`,
  })
}

module.exports = {
  processNext,
  handlePlay,
  handleShow,
  handleSkip,
  handleStop,
  handleQueue,
  handleNowPlaying,
  handleShuffle,
  handleLoop,
  handleRemove,
  handleMove,
  handleLyrics,
  handleStatus,
}
