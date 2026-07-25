# wa-music-bot

A WhatsApp bot that searches and plays audio from YouTube using [Baileys](https://github.com/WhiskeySockets/Baileys).

## Requirements

- Node.js >= 18
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) installed and on PATH
- ffmpeg (required by yt-dlp for audio conversion)

## Setup

```bash
npm install
npm start
```

Scan the QR code with your WhatsApp to authenticate.

## Commands

| Command | Description |
|---------|-------------|
| `.play <song or URL>` | Play a song or queue a YouTube playlist |
| `.skip` | Skip the current song |
| `.stop` | Clear the queue and stop playback |
| `.queue` | Show the current queue |
| `.nowplaying` / `.np` | Show the currently playing song |
| `.shuffle` | Shuffle the queue |
| `.loop <none\|one\|all>` | Set loop mode |
| `.remove <n>` | Remove song at position n |
| `.move <from> <to>` | Move a song in the queue |
| `.lyrics` | Fetch lyrics for the current song |
| `.save <name>` | Save the queue as a playlist |
| `.load <name>` | Load a saved playlist |
| `.list` | List saved playlists |
| `.delete <name>` | Delete a saved playlist |
| `.help` | Show all commands |

## Project Structure

```
index.js              Entry point
src/
  config.js           Configuration
  bot.js              WhatsApp connection + message router
  handlers/
    play.js           Music commands (play, skip, queue, etc.)
    playlist.js       Playlist persistence (save/load/list/delete)
    help.js           Help command
  services/
    queue.js          Per-chat queue with shuffle/loop/move
    youtube.js        YouTube search, download, playlist extraction
    lyrics.js         Lyrics lookup (lyrics-finder)
    playlist.js       File-based playlist storage
```
