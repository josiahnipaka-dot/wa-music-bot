const config = require('../config')

const COMMANDS = [
  { cmd: 'play', desc: 'Search and play a song (or add to queue)' },
  { cmd: 'show', desc: 'Search and send a video' },
  { cmd: 'skip', desc: 'Skip the current song' },
  { cmd: 'stop', desc: 'Clear the queue' },
  { cmd: 'queue', desc: 'Show the current queue' },
  { cmd: 'nowplaying', desc: 'Show the currently playing song' },
  { cmd: 'shuffle', desc: 'Shuffle the queue' },
  { cmd: 'loop', desc: 'Set loop mode: none, one, or all' },
  { cmd: 'remove', desc: 'Remove a song by position (.remove <n>)' },
  { cmd: 'move', desc: 'Move a song (.move <from> <to>)' },
  { cmd: 'lyrics', desc: 'Get lyrics for the current song' },
  { cmd: 'save', desc: 'Save queue as a playlist (.save <name>)' },
  { cmd: 'load', desc: 'Load a saved playlist (.load <name>)' },
  { cmd: 'list', desc: 'List saved playlists' },
  { cmd: 'delete', desc: 'Delete a saved playlist (.delete <name>)' },
  { cmd: 'status', desc: 'Show bot status' },
  { cmd: 'help', desc: 'Show this message' },
]

async function handleHelp(sock, from) {
  const prefix = config.PREFIX
  const lines = COMMANDS.map((c) => `${prefix}${c.cmd} -- ${c.desc}`)
  return sock.sendMessage(from, {
    text: `Commands:\n\n${lines.join('\n')}`,
  })
}

module.exports = { handleHelp, COMMANDS }
