const lyricsFinder = require('lyrics-finder')
const cheerio = require('cheerio')

async function getLyrics(title, artist) {
  try {
    const lyrics = await lyricsFinder(artist, title)
    if (lyrics) return lyrics
  } catch {}

  try {
    return await fromAZLyrics(title, artist)
  } catch {
    return null
  }
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'

async function fromAZLyrics(title, artist) {
  if (!artist) return null

  const artistSlug = artist.toLowerCase().replace(/[^a-z0-9]/g, '')
  const titleSlug = title.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!artistSlug || !titleSlug) return null

  const url = `https://www.azlyrics.com/lyrics/${artistSlug}/${titleSlug}.html`

  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) return null

  const html = await res.text()
  if (html.includes('request for access') || html.includes('captcha')) {
    return null
  }

  const $ = cheerio.load(html)

  const mainDiv = $('div.col-xs-12.col-lg-8.text-center')
  if (!mainDiv.length) return null

  let lyricsText = ''

  mainDiv.find('div').each((_, el) => {
    const $el = $(el)
    const htmlContent = $el.html() || ''
    const textContent = $el.text().trim()
    const brCount = (htmlContent.match(/<br\s*\/?>/gi) || []).length

    if (brCount >= 3 && textContent.length > 100) {
      lyricsText = textContent
      return false
    }
  })

  if (!lyricsText) return null

  return (
    lyricsText
      .replace(/^.*lyrics\s*$/gim, '')
      .replace(/Submit Corrections.*$/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim() || null
  )
}

module.exports = { getLyrics }
