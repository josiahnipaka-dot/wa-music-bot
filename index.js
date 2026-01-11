const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require('@whiskeysockets/baileys')

const pino = require('pino')
const qrcode = require('qrcode-terminal')
const yts = require('yt-search')
const fs = require('fs')
const { exec } = require('child_process')

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth')

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' })
  })

  // CONNECTION
  sock.ev.on('connection.update', (update) => {
    const { connection, qr, lastDisconnect } = update

    if (qr) {
      console.log('\n📱 Scan QR with NORMAL WhatsApp\n')
      qrcode.generate(qr, { small: true })
    }

    if (connection === 'open') {
      console.log('✅ WhatsApp Connected!')
    }

    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode
      if (reason !== DisconnectReason.loggedOut) {
        startBot()
      }
    }
  })

  sock.ev.on('creds.update', saveCreds)

  // MESSAGES
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages?.[0]
    if (!msg || !msg.message || msg.key.fromMe) return

    const from = msg.key.remoteJid
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      ''

    // ===== .play =====
    if (text.startsWith('.play ')) {
      const query = text.slice(6).trim()
      if (!query) return

      // 1️⃣ SEARCH MESSAGE
      await sock.sendMessage(from, {
        text: '🔍 Searching for your song...'
      })

      const search = await yts(query)
      const video = search.videos[0]

      if (!video) {
        return sock.sendMessage(from, {
          text: '❌ Song not found.'
        })
      }

      const file = `${video.videoId}.mp3`

      // 2️⃣ DOWNLOAD AUDIO
      exec(
        `yt-dlp -x --audio-format mp3 -o "${file}" "${video.url}"`,
        async (err) => {
          if (err) {
            console.error(err)
            return sock.sendMessage(from, {
              text: '❌ Failed to download audio.'
            })
          }

          // 3️⃣ SEND ONE FINAL MESSAGE (AUDIO + THUMBNAIL)
          await sock.sendMessage(from, {
            audio: fs.readFileSync(file),
            mimetype: 'audio/mpeg',
            contextInfo: {
              externalAdReply: {
                title: video.title,
                body: '🎵 Music Bot',
                thumbnailUrl: video.thumbnail,
                mediaType: 1,
                renderLargerThumbnail: true,
                sourceUrl: video.url
              }
            }
          })

          fs.unlinkSync(file)
        }
      )
    }
  })
}

startBot().catch(console.error)
