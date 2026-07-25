const fs = require('fs')
const path = require('path')
const config = require('../config')

function _sanitize(id) {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_')
}

function _dir(chatId) {
  return path.join(config.PLAYLISTS_DIR, _sanitize(chatId))
}

function _ensureDir(chatId) {
  const dir = _dir(chatId)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return dir
}

function _file(chatId, name) {
  return path.join(_ensureDir(chatId), `${_sanitize(name)}.json`)
}

function save(chatId, name, items) {
  const file = _file(chatId, name)
  fs.writeFileSync(file, JSON.stringify(items, null, 2))
}

function load(chatId, name) {
  const file = _file(chatId, name)
  if (!fs.existsSync(file)) return null
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function list(chatId) {
  const dir = _dir(chatId)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''))
}

function remove(chatId, name) {
  const file = _file(chatId, name)
  if (!fs.existsSync(file)) return false
  fs.unlinkSync(file)
  return true
}

module.exports = { save, load, list, remove }
