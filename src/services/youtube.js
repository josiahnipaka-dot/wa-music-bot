const yts = require('yt-search')
const { spawn } = require('child_process')
const fs = require('fs')

const _downloads = new Map()

async function search(query) {
  const result = await yts(query)
  return result.videos[0] || null
}

async function searchPlaylist(url) {
  return new Promise((resolve, reject) => {
    const proc = spawn('yt-dlp', [
      '--flat-playlist',
      '--dump-single-json',
      url,
    ])

    let output = ''
    proc.stdout.on('data', (data) => {
      output += data.toString()
    })

    proc.stderr.on('data', () => {})

    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error('Failed to fetch playlist'))
      }
      try {
        const data = JSON.parse(output)
        const entries = data.entries || []
        resolve(
          entries.map((e) => ({
            title: e.title || 'Unknown',
            videoId: e.id,
            url: `https://youtu.be/${e.id}`,
            thumbnail: `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`,
          }))
        )
      } catch (err) {
        reject(err)
      }
    })

    proc.on('error', reject)
  })
}

function _download(video, chatId, type, args) {
  const key = `${type}:${chatId}`
  const file = `${video.videoId}.${type === 'audio' ? 'mp3' : 'mp4'}`
  const proc = spawn('yt-dlp', [...args, '-o', file, '--no-playlist', video.url])

  const entry = { proc, file, cancelled: false }
  _downloads.set(key, entry)

  return new Promise((resolve, reject) => {
    let errorOutput = ''

    proc.stderr.on('data', (data) => {
      errorOutput += data.toString()
    })

    proc.on('close', (code) => {
      _downloads.delete(key)
      if (entry.cancelled) {
        reject(new Error('Cancelled'))
      } else if (code === 0) {
        resolve(file)
      } else {
        reject(new Error(errorOutput || 'Download failed'))
      }
    })

    proc.on('error', (err) => {
      _downloads.delete(key)
      reject(err)
    })
  })
}

function download(video, chatId) {
  return _download(video, chatId, 'audio', [
    '-x',
    '--audio-format',
    'mp3',
  ])
}

function downloadVideo(video, chatId) {
  return _download(video, chatId, 'video', [
    '-f',
    'best[height<=720][ext=mp4]',
  ])
}

function cancel(chatId, type) {
  const keys = type
    ? [`${type}:${chatId}`]
    : [`audio:${chatId}`, `video:${chatId}`]

  for (const key of keys) {
    const entry = _downloads.get(key)
    if (entry) {
      entry.cancelled = true
      try {
        entry.proc.kill('SIGTERM')
      } catch {}
      cleanup(entry.file)
      _downloads.delete(key)
    }
  }
}

function cleanup(file) {
  try {
    if (fs.existsSync(file)) fs.unlinkSync(file)
  } catch {}
}

module.exports = { search, searchPlaylist, download, downloadVideo, cancel, cleanup }
