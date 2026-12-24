import { request, t } from './hostAPI'
import { USER_AGENT } from './constants'

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

export const verifyUrl = async (url: string, timeout = 15_000) => {
  const resp = await request(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Range: 'bytes=0-1',
    },
    needRaw: true,
    timeout,
  })
  if (!resp.statusCode || resp.statusCode < 200 || resp.statusCode >= 300) {
    throw new Error(`verify url failed: [${resp.statusCode ?? 'unknown'}] ${url.slice(0, 120)}`)
  }
  const headers = (resp.headers ?? {}) as Record<string, unknown>
  const contentType = String(headers['content-type'] ?? headers['Content-Type'] ?? '').toLowerCase()
  const raw = resp.raw
  let head = ''
  if (raw && raw.length) {
    head = Array.from(raw.subarray(0, 16))
      .map((b) => String.fromCharCode(b))
      .join('')
      .trim()
      .toLowerCase()
  }
  const looksMarkup = head.startsWith('<!doc') || head.startsWith('<html') || head.startsWith('<?xml') || head.startsWith('{') || head.startsWith('[')
  if (contentType.includes('json') || contentType.includes('html') || contentType.includes('xml') || contentType.startsWith('text/') || looksMarkup) {
    throw new Error(t('error.invalidAudioResponse', { message: contentType.split(';')[0].trim() || 'text/html' }))
  }
  return resp.history[resp.history.length - 1] ?? url
}

export const formatInterval = (ms?: number | null): string | null => {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null
  const total = Math.round(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const formatSize = (bytes?: number | null): string | null => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null
  const mb = bytes / 1024 / 1024
  return mb >= 1 ? `${mb.toFixed(2)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`
}

export const formatDisplaySize = (mb: number) => (mb >= 100 ? Math.round(mb) : mb.toFixed(1))

const ILLEGAL_FILE_NAME_RXP = /[\\/:*?"<>|\u0000-\u001f]/g

export const sanitizeFileName = (name: string): string => {
  const result = name
    .replace(ILLEGAL_FILE_NAME_RXP, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 120)
  return result || '未命名'
}