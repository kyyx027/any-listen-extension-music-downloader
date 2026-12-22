import { USER_AGENT } from './shared/constants'
import { console, request } from './shared/hostAPI'
import { formatInterval, formatSize } from './shared/utils'

const BASE_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'https://music.163.com/',
  Origin: 'https://music.163.com',
}

interface WySongSizes {
  l?: number
  m?: number
  h?: number
  sq?: number
  hr?: number
}

export interface WySong {
  id: number
  name: string
  singers: string[]
  albumName: string
  albumId: number
  picUrl: string | null
  durationMs: number
  maxBr: number
  maxBrLevel: string | null
  sizes: WySongSizes
}

const parseBody = (body: unknown): any => {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body)
    } catch {
      return null
    }
  }
  return body
}

const normalizeNewSong = (raw: any): WySong => {
  const privilege = raw?.privilege ?? null
  return {
    id: raw.id,
    name: raw.name ?? '',
    singers: Array.isArray(raw.ar) ? raw.ar.map((a: any) => a?.name).filter(Boolean) : [],
    albumName: raw.al?.name ?? '',
    albumId: raw.al?.id ?? 0,
    picUrl: raw.al?.picUrl ?? null,
    durationMs: Number(raw.dt) || 0,
    maxBr: Number(privilege?.maxbr ?? (raw.sq ? 999000 : raw.h ? 320000 : 128000)),
    maxBrLevel: privilege?.maxBrLevel ?? null,
    sizes: {
      l: raw.l?.size,
      m: raw.m?.size,
      h: raw.h?.size,
      sq: raw.sq?.size,
      hr: raw.hr?.size,
    },
  }
}

const normalizeOldSong = (raw: any): WySong => {
  return {
    id: raw.id,
    name: raw.name ?? '',
    singers: Array.isArray(raw.artists) ? raw.artists.map((a: any) => a?.name).filter(Boolean) : [],
    albumName: raw.album?.name ?? '',
    albumId: raw.album?.id ?? 0,
    picUrl: raw.album?.picUrl ?? null,
    durationMs: Number(raw.duration) || 0,
    maxBr: Number(raw.maxbr ?? 320000),
    maxBrLevel: null,
    sizes: {
      l: raw.l?.size,
      m: raw.m?.size,
      h: raw.h?.size,
      sq: raw.sq?.size,
      hr: raw.hr?.size,
    },
  }
}

const normalizeCompareText = (text: string) => text.toLowerCase().replace(/[\s\-_/·.,'"‘’“”]/g, '')
const stripBrackets = (text: string) => text.replace(/[(（[【].*?[)）\]】]/g, '').trim()

// 网易云免登录搜索会把翻唱/伴奏排在前面，这里按「歌名 + 歌手」匹配度做一次轻量重排
const rankWySongs = (list: WySong[], keyword: string): WySong[] => {
  if (list.length < 2) return list
  const parts = keyword.split(/\s*[-–—]\s*/)
  const title = normalizeCompareText(parts[0] || keyword)
  const singer = normalizeCompareText(parts[1] ?? '')
  if (!title) return list
  return list
    .map((song, index) => {
      const nameN = normalizeCompareText(song.name)
      const namePlain = normalizeCompareText(stripBrackets(song.name))
      const singersN = normalizeCompareText(song.singers.join(' '))
      let score = 0
      if (nameN === title) score += 50
      else if (namePlain === title) score += 20
      else if (nameN.includes(title)) score += 10
      if (singer) {
        if (singersN.includes(singer)) score += 50
        if (song.singers.some((name) => normalizeCompareText(name) === singer)) score += 10
      }
      return { song, index, score }
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((item) => item.song)
}

export const searchWy = async (keyword: string, limit = 10, offset = 0): Promise<{ list: WySong[]; total: number }> => {
  let lastError: unknown = null
  try {
    const resp = await request('https://music.163.com/api/cloudsearch/pc', {
      method: 'POST',
      form: { s: keyword, type: 1, limit, offset, total: 'true' },
      headers: BASE_HEADERS,
      timeout: 15_000,
    })
    const data = parseBody(resp.body)
    if (data?.code === 200 && Array.isArray(data?.result?.songs)) {
      const songs: any[] = data.result.songs
      return {
        list: rankWySongs(songs.map(normalizeNewSong), keyword),
        total: Number(data.result.songCount) || songs.length,
      }
    }
    lastError = new Error(`code=${data?.code ?? 'unknown'} ${data?.message ?? data?.msg ?? ''}`.trim())
  } catch (error) {
    lastError = error
  }
  console.warn(`[NetEase] cloudsearch failed, fallback to search/get/web: ${(lastError as Error)?.message ?? lastError}`)
  const resp = await request('https://music.163.com/api/search/get/web', {
    method: 'GET',
    query: { s: keyword, type: 1, limit, offset },
    headers: BASE_HEADERS,
    timeout: 15_000,
  })
  const data = parseBody(resp.body)
  if (data?.code !== 200 || !Array.isArray(data?.result?.songs)) {
    throw new Error(`code=${data?.code ?? 'unknown'} ${data?.message ?? data?.msg ?? ''}`.trim())
  }
  const songs: any[] = data.result.songs
  return {
    list: rankWySongs(songs.map(normalizeOldSong), keyword),
    total: Number(data.result.songCount) || songs.length,
  }
}

export const getWySongsDetail = async (ids: number[]): Promise<WySong[]> => {
  const validIds = ids.filter((id) => Number.isFinite(id) && id > 0)
  if (!validIds.length) return []
  const uniqueIds = [...new Set(validIds)]
  const resp = await request('https://music.163.com/api/v3/song/detail', {
    method: 'POST',
    form: { c: JSON.stringify(uniqueIds.map((id) => ({ id }))) },
    headers: BASE_HEADERS,
    timeout: 15_000,
  })
  const data = parseBody(resp.body)
  if (data?.code !== 200 || !Array.isArray(data?.songs)) {
    throw new Error(`code=${data?.code ?? 'unknown'} ${data?.message ?? data?.msg ?? ''}`.trim())
  }
  const songMap = new Map<number, WySong>()
  for (const raw of data.songs as any[]) {
    const song = normalizeNewSong(raw)
    songMap.set(song.id, song)
  }
  return validIds.map((id) => songMap.get(id)).filter((s): s is WySong => s != null)
}

export const wySongToMusicInfo = (song: WySong, now = Date.now()): AnyListen_API.MusicInfoOnline => {
  const qualitys: NonNullable<AnyListen_API.MusicInfoOnline['meta']['qualitys']> = {
    '128k': { sizeStr: formatSize(song.sizes.l) },
  }
  if (song.maxBr >= 320000 || song.sizes.h) qualitys['320k'] = { sizeStr: formatSize(song.sizes.h) }
  if (song.maxBr >= 999000 || song.sizes.sq) qualitys.flac = { sizeStr: formatSize(song.sizes.sq) }
  if (song.maxBrLevel === 'hires' || song.sizes.hr) qualitys.flac24bit = { sizeStr: formatSize(song.sizes.hr) }

  return {
    id: `wy_${song.id}`,
    name: song.name,
    singer: song.singers.join(' / ') || '未知歌手',
    interval: formatInterval(song.durationMs),
    isLocal: false,
    meta: {
      musicId: String(song.id),
      albumName: song.albumName,
      albumId: String(song.albumId),
      picUrl: song.picUrl,
      createTime: now,
      updateTime: now,
      posTime: now,
      source: 'wy',
      qualitys,
    },
  }
}

export const matchWySongId = (text: string): number | null => {
  const match =
    /music\.163\.com\/[^\s"'<>]*?song[^\s"'<>]*?[?&]id=(\d+)/i.exec(text) ??
    /music\.163\.com\/song\/(\d+)/i.exec(text) ??
    /[?&]id=(\d{4,})/.exec(text)
  return match ? Number(match[1]) : null
}

const resolveShortLink = async (url: string): Promise<number | null> => {
  try {
    const resp = await request(url, {
      needRaw: true,
      maxRedirect: 5,
      timeout: 15_000,
      headers: { 'User-Agent': USER_AGENT },
    })
    const history = Array.isArray(resp.history) ? resp.history : []
    for (let i = history.length - 1; i >= 0; i--) {
      const id = matchWySongId(history[i])
      if (id) return id
    }
  } catch (error) {
    console.warn(`[NetEase] resolve short link failed: ${(error as Error).message}`)
  }
  return null
}

export interface ParsedLineInput {
  id?: number
  keyword: string
}

export const parseLineInput = async (text: string): Promise<ParsedLineInput> => {
  const trimmed = text.trim()
  if (!trimmed) return { keyword: '' }
  if (/^\d{4,}$/.test(trimmed)) return { id: Number(trimmed), keyword: trimmed }
  const directId = matchWySongId(trimmed)
  if (directId) return { id: directId, keyword: trimmed }
  const shortLink = /https?:\/\/[^\s"'<>]*163cn\.tv\/[A-Za-z0-9_-]+/i.exec(trimmed)?.[0]
  if (shortLink) {
    const resolvedId = await resolveShortLink(shortLink)
    if (resolvedId) return { id: resolvedId, keyword: trimmed }
  }
  // 分享文案：分享xxx的单曲《歌名》: https://...
  const title = /《(.+?)》/.exec(trimmed)?.[1]
  const singer = /分享(.+?)的单曲/.exec(trimmed)?.[1]
  if (title) return { keyword: `${title}${singer ? ` ${singer}` : ''}` }
  return { keyword: trimmed }
}