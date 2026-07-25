const path = require('path')

module.exports = {
  PREFIX: '.',
  AUTH_DIR: path.resolve('./auth'),
  LOG_LEVEL: 'silent',
  MAX_QUEUE_PER_CHAT: 50,
  ADMINS: [],
  ALLOWED_GROUPS: [],
  PLAYLISTS_DIR: path.resolve('./playlists'),
}
