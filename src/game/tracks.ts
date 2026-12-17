import { shuffle } from './shuffle.js'

const ARTISTS_PER_LOAD = 6

const BASE_URL = 'https://itunes.apple.com/search'

export const GENRE_ARTISTS: Record<string, string[]> = {
  Rock: [
    'Queen',
    'Nirvana',
    'Eagles',
    'AC/DC',
    'Foo Fighters',
    'Guns N’ Roses',
    'The Rolling Stones',
    'Led Zeppelin',
    'Red Hot Chili Peppers',
    'Arctic Monkeys',
    'The Killers',
    'Muse',
  ],
  Pop: [
    'Taylor Swift',
    'Dua Lipa',
    'Ed Sheeran',
    'Billie Eilish',
    'The Weeknd',
    'Ariana Grande',
    'Lady Gaga',
    'Bruno Mars',
    'Katy Perry',
    'Harry Styles',
    'Rihanna',
    'Olivia Rodrigo',
  ],
  'Hip-Hop': [
    'Eminem',
    'Kendrick Lamar',
    'Drake',
    'Jay-Z',
    'Kanye West',
    '50 Cent',
    'Travis Scott',
    'Snoop Dogg',
    'Nicki Minaj',
    'J. Cole',
    'Lil Wayne',
    '2Pac',
  ],
  Electronic: [
    'Daft Punk',
    'Calvin Harris',
    'Avicii',
    'Zedd',
    'The Chemical Brothers',
    'Deadmau5',
    'David Guetta',
    'Skrillex',
    'The Prodigy',
    'Disclosure',
    'Martin Garrix',
    'Swedish House Mafia',
  ],
  Jazz: [
    'Miles Davis',
    'John Coltrane',
    'Louis Armstrong',
    'Ella Fitzgerald',
    'Nina Simone',
    'Billie Holiday',
    'Duke Ellington',
    'Dave Brubeck',
    'Chet Baker',
    'Herbie Hancock',
    'Thelonious Monk',
    'Norah Jones',
  ],
  Metal: [
    'Metallica',
    'Iron Maiden',
    'Black Sabbath',
    'Slipknot',
    'System Of A Down',
    'Rammstein',
    'Megadeth',
    'Judas Priest',
    'Pantera',
    'Korn',
    'Avenged Sevenfold',
    'Slayer',
  ],
}
export interface Track {
  trackId: number
  trackName: string
  artistName: string
  collectionName: string
  previewUrl?: string
  artworkUrl100: string
  primaryGenreName: string
}

interface SearchResponse {
  resultCount: number
  results: Track[]
}

function normalizeTitle(title: string): string {
  return title
    .replace(/\s*\(feat\..*?\)/gi, '')
    .replace(/\s*\(Radio Edit\)/gi, '')
    .replace(/\s*-\s*Remaster(ed)?.*$/i, '')
    .replace(/\s*\([^)]*?\bVersion\b[^)]*?\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export async function getTracks(term: string, limit = 50, attribute?: string): Promise<Track[]> {
  const params = new URLSearchParams({
    term,
    entity: 'song',
    limit: String(limit),
  })
  if (attribute) params.set('attribute', attribute)

  const response = await fetch(`${BASE_URL}?${params}`)

  if (!response.ok) {
    throw new Error(`Ошибка запроса: ${response.status}`)
  }

  const data: SearchResponse = await response.json()
  const withPreview = data.results.filter((track) => track.previewUrl)

  const getKey = (track: Track) =>
    normalizeTitle(track.trackName).toLowerCase() + '|' + track.artistName.toLowerCase()

  return withPreview.filter(
    (track, index) => withPreview.findIndex((other) => getKey(other) === getKey(track)) === index,
  )
}

export async function getTracksByGenre(genre: string): Promise<Track[]> {
  const artists = GENRE_ARTISTS[genre]
  if (!artists) throw new Error(`Неизвестный жанр: ${genre}`)

  const picked = shuffle(artists).slice(0, ARTISTS_PER_LOAD)

  const results = await Promise.allSettled(
    picked.map((artist) => getTracks(artist, 25, 'artistTerm')),
  )

  const tracks = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))

  if (tracks.length === 0) {
    throw new Error('Не удалось загрузить треки, попробуйте позже')
  }

  return tracks
}
