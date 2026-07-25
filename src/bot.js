const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
} = require('@whiskeysockets/baileys')

const pino = require('pino')
const qrcode = require('qrcode-terminal')
const config = require('./config')
const {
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
} = require('./handlers/play')
const {
  handleSave,
  handleLoad,
  handleList,
  handleDelete,
} = require('./handlers/playlist')
const { handleHelp } = require('./handlers/help')
const stats = require('./utils/stats')

async function createBot() {
  const { state, saveCreds } = await useMultiFileAuthState(config.AUTH_DIR)

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: config.LOG_LEVEL }),
  })

  sock.ev.on('connection.update', (update) => {
    const { connection, qr, lastDisconnect } = update

    if (qr) {
      console.log('\nScan QR with WhatsApp\n')
      qrcode.generate(qr, { small: true })
    }

    if (connection === 'open') {
      console.log('WhatsApp Connected!')
      stats.setConnected(true)
    }

    if (connection === 'close') {
      stats.setConnected(false)
      const reason = lastDisconnect?.error?.output?.statusCode
      if (reason !== DisconnectReason.loggedOut) {
        createBot()
      }
    }
  })

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages?.[0]
    if (!msg || !msg.message || msg.key.fromMe) return

    const from = msg.key.remoteJid

    if (config.ALLOWED_GROUPS.length > 0) {
      if (!from.endsWith('@g.us') || !config.ALLOWED_GROUPS.includes(from)) {
        return
      }
    }

    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      ''

    if (!text.startsWith(config.PREFIX)) return

    const parts = text.slice(config.PREFIX.length).split(/\s+/)
    const command = parts[0].toLowerCase()
    const args = parts.slice(1).join(' ').trim()

    const handlers = {
      play: () => handlePlay(sock, from, args),
      show: () => handleShow(sock, from, args),
      skip: () => handleSkip(sock, from),
      stop: () => handleStop(sock, from),
      queue: () => handleQueue(sock, from),
      nowplaying: () => handleNowPlaying(sock, from),
      np: () => handleNowPlaying(sock, from),
      shuffle: () => handleShuffle(sock, from),
      loop: () => handleLoop(sock, from, args),
      remove: () => handleRemove(sock, from, args),
      move: () => handleMove(sock, from, args),
      lyrics: () => handleLyrics(sock, from),
      save: () => handleSave(sock, from, args),
      load: () => handleLoad(sock, from, args),
      list: () => handleList(sock, from),
      delete: () => handleDelete(sock, from, args),
      status: () => handleStatus(sock, from),
      help: () => handleHelp(sock, from),
    }

    const handler = handlers[command]
    if (handler) {
      try {
        await handler()
      } catch (err) {
        console.error(err)
        await sock.sendMessage(from, { text: 'Internal error.' })
      }
    }
  })

  return sock
}

module.exports = { createBot }
