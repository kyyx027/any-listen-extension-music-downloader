import { ensureScriptsLoaded, getEnabledScriptIds, getLoadFailures } from './lx/manager'
import { getMusicUrl, probeScript, scripts } from './lx/runtime'
import { getScriptInfos, updateScriptHealth } from './lx/sourceManage'
import { getWySongsDetail, parseLineInput, searchWy, wySongToMusicInfo } from './netease'
import type { WySong } from './netease'
import { AUDIO_EXTENSIONS, MAX_AUDIO_SIZE, QUALITY_ORDER, USER_AGENT } from './shared/constants'
import { app, configuration, console, dataConverter, request, t } from './shared/hostAPI'
import { formatDisplaySize, formatInterval, sanitizeFileName } from './shared/utils'

const PAGE_SIZE = 5
const SEARCH_LIMIT = 10
const MAX_SUMMARY_LINES = 15
const DEFAULT_QUALITY = '320k'
const DEFAULT_FILE_NAME_FORMAT = '{name} - {singer}'
const DEFAULT_DOWNLOAD_DIR = '%USERPROFILE%\\Music\\AnyListen'

interface DownloadConfig {
  quality: string
  fileNameFormat: string
  downloadDir: string
}

let busy = false

const notify = (message: string) => {
  void app.showMessage(message, { modal: false }).catch(() => {})
}

const showModal = async (
  title: string,
  message: string,
  buttons?: AnyListen_API.MessageButton[],
  textSelect = false
): Promise<number | null> => {
  try {
    const result = await app.showMessage(message, {
      title,
      modal: true,
      textSelect,
      buttons: buttons ?? [{ text: t('dialog.ok') }],
    })
    return typeof result === 'number' ? result : null
  } catch (error) {
    console.warn('show message box failed:', error)
    return null
  }
}

const showError = async (message: string) => {
  await showModal(t('result.errorTitle'), message)
}

const promptInput = async (options: { title: string; prompt?: string; placeholder?: string; validateInput?: (value: string) => string }): Promise<string | null> => {
  try {
    const result = await app.showInputDialog({
      title: options.title,
      prompt: options.prompt,
      placeholder: options.placeholder,
      validateInput: async (value) => options.validateInput?.(value) ?? '',
    })
    const trimmed = typeof result === 'string' ? result.trim() : ''
    return trimmed || null
  } catch {
    return null
  }
}

const getDownloadConfig = async (): Promise<DownloadConfig> => {
  const [quality, fileNameFormat, downloadDir] = await configuration.getConfigs<
    [string | undefined, string | undefined, string | undefined]
  >(['quality', 'fileNameFormat', 'downloadDir'])
  return {
    quality: quality || DEFAULT_QUALITY,
    fileNameFormat: (fileNameFormat || '').trim() || DEFAULT_FILE_NAME_FORMAT,
    downloadDir: (downloadDir === undefined ? DEFAULT_DOWNLOAD_DIR : downloadDir).trim(),
  }
}

const guard = async (task: () => Promise<void>) => {
  if (busy) {
    notify(t('error.busy'))
    return
  }
  busy = true
  try {
    await task()
  } catch (error) {
    console.error(error)
    await showError((error as Error).message || String(error))
  } finally {
    busy = false
  }
}

const getUrlExt = (url: string): string | null => {
  const match = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(url)
  const ext = match?.[1]?.toLowerCase() ?? ''
  return (AUDIO_EXTENSIONS as readonly string[]).includes(ext) ? ext : null
}

const resolveDownload = async (musicInfo: AnyListen_API.MusicInfoOnline, quality: string) => {
  const result = await getMusicUrl(musicInfo, quality)
  const ext = getUrlExt(result.url) ?? (result.quality.startsWith('flac') ? 'flac' : 'mp3')
  return {
    ...result,
    ext,
  }
}

const CHUNK_SIZE = 2_097_150 // 2MB，3 的倍数，分片 base64 可直接拼接

export interface DownloadProgress {
  phase: 'resolving' | 'downloading' | 'saving' | 'paused' | 'done'
  progress: number
  received: number
  total: number
}

class DownloadCanceledError extends Error {
  code = 'ALX_CANCELED'
  constructor() {
    super('__ALX_PAUSED__')
  }
}

const progressStore = new Map<string, DownloadProgress>()
const canceledTasks = new Set<string>()
const isTaskCanceled = (taskId: string) => !!taskId && canceledTasks.has(taskId)

export const cancelDownloadCommand = async (input: unknown) => {
  const raw = Array.isArray(input) ? input[0] : input
  const id = typeof raw === 'string' ? raw : ''
  if (!id) return false
  canceledTasks.add(id)
  if (canceledTasks.size > 500) {
    const first = canceledTasks.values().next().value
    if (first && first !== id) canceledTasks.delete(first)
  }
  const prev = progressStore.get(id)
  if (prev) updateProgress(id, { phase: 'paused' })
  return true
}

const updateProgress = (taskId: unknown, patch: Partial<DownloadProgress>) => {
  const id = typeof taskId === 'string' ? taskId : ''
  if (!id) return
  const prev = progressStore.get(id) ?? { phase: 'resolving', progress: 0, received: 0, total: 0 }
  progressStore.set(id, { ...prev, ...patch })
  if (progressStore.size > 200) {
    const first = progressStore.keys().next().value
    if (first && first !== id) progressStore.delete(first)
  }
}

export const getDownloadProgressCommand = async (input: unknown) => {
  const raw = Array.isArray(input) ? input[0] : input
  const id = typeof raw === 'string' ? raw : ''
  if (!id) return null
  return progressStore.get(id) ?? null
}

const estimateAudioBytes = (musicInfo: AnyListen_API.MusicInfoOnline, quality: string): number => {
  const qs = musicInfo.meta && musicInfo.meta.qualitys
  const meta = qs && typeof qs === 'object' ? (qs as Record<string, any>)[quality] : null
  const sizeStr = meta && typeof meta === 'object' && typeof meta.sizeStr === 'string' ? meta.sizeStr : ''
  const m = sizeStr.replace(/,/g, '').match(/([\d.]+)\s*(GB|MB|KB|B)/i)
  if (!m) return 0
  const v = parseFloat(m[1])
  if (!isFinite(v)) return 0
  const unit = m[2].toUpperCase()
  return unit === 'GB' ? v * 1073741824 : unit === 'MB' ? v * 1048576 : unit === 'KB' ? v * 1024 : v
}

const validateAudioResponse = (resp: { statusCode?: number; headers: Record<string, any>; raw?: Uint8Array }) => {
  if (!resp.statusCode || resp.statusCode < 200 || resp.statusCode >= 300) {
    throw new Error(`HTTP ${resp.statusCode ?? 'unknown'}`)
  }
  const contentType = String(resp.headers['content-type'] ?? '').toLowerCase()
  if (contentType.includes('json') || contentType.includes('html') || contentType.includes('xml') || contentType.startsWith('text/')) {
    throw new Error(t('error.invalidAudioResponse', { message: contentType.split(';')[0] || 'text' }))
  }
  const raw = resp.raw
  if (!raw || !raw.byteLength) throw new Error(t('error.invalidAudioResponse', { message: 'empty body' }))
  if (raw.byteLength > MAX_AUDIO_SIZE) {
    throw new Error(t('error.audioTooLarge', { size: formatDisplaySize(raw.byteLength / 1024 / 1024) }))
  }
}

const fetchAudio = async (
  url: string,
  onProgress?: (received: number, total: number) => void,
  shouldCancel?: () => boolean
): Promise<{ base64: string; size: number }> => {
  const checkCancel = () => {
    if (shouldCancel?.()) throw new DownloadCanceledError()
  }
  const plain = async () => {
    checkCancel()
    const resp = await request(url, {
      needRaw: true,
      timeout: 300_000,
      headers: { 'User-Agent': USER_AGENT },
    })
    checkCancel()
    validateAudioResponse(resp)
    onProgress?.(resp.raw.byteLength, resp.raw.byteLength)
    return {
      base64: await dataConverter(resp.raw, 'base64'),
      size: resp.raw.byteLength,
    }
  }

  checkCancel()
  let first: Awaited<ReturnType<typeof request>> | null = null
  try {
    first = await request(url, {
      needRaw: true,
      timeout: 300_000,
      headers: { 'User-Agent': USER_AGENT, Range: `bytes=0-${CHUNK_SIZE - 1}` },
    })
  } catch (error) {
    if (error instanceof DownloadCanceledError) throw error
    checkCancel()
    return plain()
  }
  checkCancel()
  if (!first || (first.statusCode !== 206 && first.statusCode !== 200)) return plain()
  checkCancel()
  validateAudioResponse(first)
  if (first.statusCode === 200) {
    onProgress?.(first.raw.byteLength, first.raw.byteLength)
    return { base64: await dataConverter(first.raw, 'base64'), size: first.raw.byteLength }
  }

  try {
    const m = /bytes\s+\d+-\d+\/(\d+|\*)/i.exec(String(first.headers['content-range'] ?? ''))
    let total = m && m[1] !== '*' ? parseInt(m[1], 10) : 0
    if (total > MAX_AUDIO_SIZE) throw new Error(t('error.audioTooLarge', { size: formatDisplaySize(total / 1024 / 1024) }))
    let received = first.raw.byteLength
    const parts: string[] = [await dataConverter(first.raw, 'base64')]
    onProgress?.(received, total)
    let guard = 0
    while ((!total || received < total) && guard++ < 4096) {
      checkCancel()
      const start = received
      const end = total ? Math.min(start + CHUNK_SIZE - 1, total - 1) : start + CHUNK_SIZE - 1
      const resp = await request(url, {
        needRaw: true,
        timeout: 300_000,
        headers: { 'User-Agent': USER_AGENT, Range: `bytes=${start}-${end}` },
      })
      checkCancel()
      if (resp.statusCode === 416) break
      if (resp.statusCode !== 206 && resp.statusCode !== 200) throw new Error(`HTTP ${resp.statusCode ?? 'unknown'}`)
      const raw = resp.raw
      if (!raw || !raw.byteLength) break
      if (received + raw.byteLength > MAX_AUDIO_SIZE) {
        throw new Error(t('error.audioTooLarge', { size: formatDisplaySize((received + raw.byteLength) / 1024 / 1024) }))
      }
      if (resp.statusCode === 200) break
      parts.push(await dataConverter(raw, 'base64'))
      received += raw.byteLength
      const isLast = raw.byteLength < end - start + 1
      if (!total && isLast) total = received
      onProgress?.(received, total || received)
      if (isLast) break
    }
    return { base64: parts.join(''), size: received }
  } catch (error) {
    if (error instanceof DownloadCanceledError) throw error
    checkCancel()
    return plain()
  }
}

const buildBaseName = (musicInfo: AnyListen_API.MusicInfoOnline, format: string): string => {
  const rawName = format
    .replace(/\{name\}/g, musicInfo.name)
    .replace(/\{singer\}/g, musicInfo.singer)
    .replace(/\{album\}/g, musicInfo.meta.albumName ?? '')
  return sanitizeFileName(rawName)
}

const pickSongByKeyword = async (keyword: string): Promise<AnyListen_API.MusicInfoOnline | null> => {
  notify(t('toast.searching', { keyword }))
  let list: WySong[]
  try {
    const result = await searchWy(keyword, SEARCH_LIMIT, 0)
    list = result.list
  } catch (error) {
    throw new Error(t('error.searchFailed', { message: (error as Error).message }))
  }
  if (!list.length) {
    await showModal(t('dialog.selectTitle'), t('error.searchEmpty', { keyword }))
    return null
  }
  const allPage = Math.ceil(list.length / PAGE_SIZE)
  let page = 0
  while (true) {
    const pageItems = list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
    const body =
      t('dialog.selectBody', { keyword, page: page + 1, allPage }) +
      '\n' +
      pageItems
        .map((item, index) =>
          t('dialog.selectItem', {
            index: index + 1,
            name: item.name,
            singer: item.singers.join(' / ') || '未知歌手',
            album: item.albumName || '未知专辑',
            interval: formatInterval(item.durationMs) ?? '--:--',
          })
        )
        .join('\n')
    const hasNext = page < allPage - 1
    const buttons: AnyListen_API.MessageButton[] = pageItems.map((_, index) => ({ text: String(index + 1) }))
    if (hasNext) buttons.push({ text: t('dialog.nextPage') })
    buttons.push({ text: t('dialog.cancel') })

    const index = await showModal(t('dialog.selectTitle'), body, buttons)
    if (index == null || index < 0) return null
    if (hasNext && index === pageItems.length) {
      page++
      continue
    }
    if (index >= pageItems.length) return null
    return wySongToMusicInfo(pageItems[index])
  }
}

const downloadToFile = async (musicInfo: AnyListen_API.MusicInfoOnline, config: DownloadConfig) => {
  notify(t('toast.resolving', { name: musicInfo.name, singer: musicInfo.singer }))
  const resolved = await resolveDownload(musicInfo, config.quality).catch((error) => {
    throw new Error(t('error.resolveUrlFailed', { name: musicInfo.name, message: (error as Error).message }))
  })
  const fileName = `${buildBaseName(musicInfo, config.fileNameFormat)}.${resolved.ext}`
  const vdir = await app.showSaveDialog({
    title: t('dialog.saveTitle'),
    saveLabel: t('dialog.saveLabel'),
    defaultFileName: fileName,
    filters: { 音频文件: [...AUDIO_EXTENSIONS] },
  })
  if (!vdir) return null

  notify(t('toast.downloading', { index: 1, total: 1, name: musicInfo.name, singer: musicInfo.singer }))
  const audio = await fetchAudio(resolved.url).catch((error) => {
    throw new Error(t('error.downloadFailed', { name: musicInfo.name, message: (error as Error).message }))
  })
  const savePath = await app.writeSaveDialogFile(vdir, '', audio.base64, 'base64').catch((error) => {
    throw new Error(t('error.saveFailed', { message: (error as Error).message }))
  })
  console.log(
    `[download] ${musicInfo.name} - ${musicInfo.singer} (${resolved.quality}, ${resolved.scriptName}) -> ${savePath} (${formatDisplaySize(audio.size / 1024 / 1024)}MB)`
  )
  return savePath
}

const ensureReady = async (): Promise<boolean> => {
  await ensureScriptsLoaded()
  if (scripts.length) return true
  const failures = getLoadFailures()
  await showError(
    failures.length
      ? `${t('error.scriptsAllFailed')}\n\n${failures
          .map((failure) => t('cmd.testSourcesFailedLine', { name: failure.name, message: failure.message }))
          .join('\n')}`
      : t('error.noEnabledScripts')
  )
  return false
}

const runDownloadSong = async () => {
  const input = await promptInput({
    title: t('dialog.searchSongTitle'),
    prompt: t('dialog.searchSongPrompt'),
    placeholder: t('dialog.searchSongPlaceholder'),
    validateInput: (value) => (value.trim() ? '' : t('error.emptyInput')),
  })
  if (!input) return

  const config = await getDownloadConfig()
  const parsed = await parseLineInput(input)

  if (!(await ensureReady())) return

  let musicInfo: AnyListen_API.MusicInfoOnline | null
  if (parsed.id) {
    const songs = await getWySongsDetail([parsed.id])
    if (!songs.length) {
      await showError(t('error.songNotFound', { id: parsed.id }))
      return
    }
    musicInfo = wySongToMusicInfo(songs[0])
  } else {
    musicInfo = await pickSongByKeyword(parsed.keyword)
  }
  if (!musicInfo) return

  const savePath = await downloadToFile(musicInfo, config)
  if (!savePath) return
  await showModal(t('result.successTitle'), t('result.successBody', { path: savePath }), undefined, true)
}

interface BatchEntry {
  label: string
  song?: WySong
  error?: string
}

const runDownloadSongs = async () => {
  const input = await promptInput({
    title: t('dialog.batchTitle'),
    prompt: t('dialog.batchPrompt'),
    placeholder: t('dialog.batchPlaceholder'),
    validateInput: (value) => (value.trim() ? '' : t('error.emptyInput')),
  })
  if (!input) return

  const rawEntries = input
    .split(/[;；\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  if (!rawEntries.length) {
    await showError(t('error.noValidEntries'))
    return
  }

  const config = await getDownloadConfig()
  if (!(await ensureReady())) return

  const entries: BatchEntry[] = []
  const idEntryIndexes: Array<{ index: number; id: number }> = []
  for (const rawEntry of rawEntries) {
    const parsed = await parseLineInput(rawEntry)
    const entry: BatchEntry = { label: parsed.keyword || rawEntry }
    if (parsed.id) idEntryIndexes.push({ index: entries.length, id: parsed.id })
    entries.push(entry)
  }

  if (idEntryIndexes.length) {
    try {
      const songs = await getWySongsDetail(idEntryIndexes.map((item) => item.id))
      const songMap = new Map<number, WySong>()
      for (const song of songs) songMap.set(song.id, song)
      for (const item of idEntryIndexes) {
        const song = songMap.get(item.id)
        if (song) entries[item.index].song = song
        else entries[item.index].error = t('error.songNotFound', { id: item.id })
      }
    } catch (error) {
      for (const item of idEntryIndexes) entries[item.index].error = (error as Error).message
    }
  }

  const dirVdir = await app.showSaveDialog({
    title: t('dialog.saveFolderTitle'),
    saveLabel: t('dialog.saveFolderLabel'),
    canSelectFolder: true,
  })
  if (!dirVdir) return

  let okCount = 0
  let failCount = 0
  const summaryLines: string[] = []
  const batchConfig = await getDownloadConfig()
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    const total = entries.length
    try {
      if (entry.error) throw new Error(entry.error)
      if (!entry.song) {
        notify(t('toast.searching', { keyword: entry.label }))
        const searchResult = await searchWy(entry.label, 1, 0)
        if (!searchResult.list.length) throw new Error(t('error.searchEmpty', { keyword: entry.label }))
        entry.song = searchResult.list[0]
      }
      const song = entry.song
      const musicInfo = wySongToMusicInfo(song)
      const resolved = await resolveDownload(musicInfo, batchConfig.quality)
      notify(t('toast.downloading', { index: i + 1, total, name: musicInfo.name, singer: musicInfo.singer }))
      const audio = await fetchAudio(resolved.url)
      const fileName = `${buildBaseName(musicInfo, batchConfig.fileNameFormat)}.${resolved.ext}`
      const savePath = await app.writeSaveDialogFile(dirVdir, fileName, audio.base64, 'base64').catch((error) => {
        throw new Error(t('error.saveFailed', { message: (error as Error).message }))
      })
      console.log(
        `[download] (${i + 1}/${total}) ${musicInfo.name} - ${musicInfo.singer} (${resolved.quality}, ${resolved.scriptName}) -> ${savePath} (${formatDisplaySize(audio.size / 1024 / 1024)}MB)`
      )
      okCount++
      summaryLines.push(t('result.batchOkLine', { name: `${musicInfo.name} - ${musicInfo.singer}` }))
    } catch (error) {
      failCount++
      const message = (error as Error).message
      console.error(`[download] (${i + 1}/${total}) ${entry.label} failed: ${message}`)
      summaryLines.push(t('result.batchFailLine', { name: entry.label, message }))
    }
  }

  const lines = summaryLines.slice(0, MAX_SUMMARY_LINES)
  if (summaryLines.length > MAX_SUMMARY_LINES) {
    lines.push(t('result.batchMoreLines', { count: summaryLines.length - MAX_SUMMARY_LINES }))
  }
  const body = `${t('result.batchSummary', { ok: okCount, fail: failCount })}\n\n${lines.join('\n')}`
  await showModal(t('result.batchTitle'), body, undefined, true)
}

export const downloadSongCommand = async () => {
  await guard(runDownloadSong)
}

export const downloadSongsCommand = async () => {
  await guard(runDownloadSongs)
}

const normalizeQuality = (value: unknown): string | null => {
  return typeof value === 'string' && (QUALITY_ORDER as readonly string[]).includes(value) ? value : null
}

const normalizeIncomingMusicInfo = (input: unknown): AnyListen_API.MusicInfoOnline | null => {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, any>
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  if (!name) return null
  const meta = raw.meta && typeof raw.meta === 'object' ? (raw.meta as Record<string, any>) : {}
  const source = typeof meta.source === 'string' ? meta.source : ''
  const musicId = meta.musicId == null ? '' : String(meta.musicId)
  const qualitys = meta.qualitys && typeof meta.qualitys === 'object' ? meta.qualitys : undefined
  const now = Date.now()
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `${source || 'wy'}_${musicId}`,
    name,
    singer: typeof raw.singer === 'string' ? raw.singer : '',
    interval: typeof raw.interval === 'string' ? raw.interval : null,
    isLocal: false,
    meta: {
      musicId,
      albumName: typeof meta.albumName === 'string' ? meta.albumName : '',
      albumId: meta.albumId == null ? undefined : String(meta.albumId),
      picUrl: typeof meta.picUrl === 'string' ? meta.picUrl : null,
      createTime: now,
      updateTime: now,
      posTime: now,
      source,
      ...(qualitys ? { qualitys } : {}),
    },
  } as AnyListen_API.MusicInfoOnline
}

// 列表按钮兜底：只有歌名/歌手（没带音乐 ID）时，用网易云搜索补全
const fillWyIdByKeyword = async (musicInfo: AnyListen_API.MusicInfoOnline) => {
  if (musicInfo.meta.source && musicInfo.meta.source !== 'wy') {
    throw new Error(t('error.noSourceForSong'))
  }
  const keyword = musicInfo.singer ? `${musicInfo.name} - ${musicInfo.singer}` : musicInfo.name
  const { list } = await searchWy(keyword, 5, 0)
  if (!list.length) throw new Error(t('error.searchEmpty', { keyword }))
  const full = wySongToMusicInfo(list[0])
  musicInfo.id = full.id
  musicInfo.meta.musicId = full.meta.musicId
  musicInfo.meta.source = 'wy'
  if (!musicInfo.meta.albumName) musicInfo.meta.albumName = full.meta.albumName
  if (!musicInfo.meta.picUrl) musicInfo.meta.picUrl = full.meta.picUrl
  if (!musicInfo.meta.qualitys) musicInfo.meta.qualitys = full.meta.qualitys
}

const noSourceError = (): Error => {
  const failures = getLoadFailures()
  if (failures.length && !scripts.length) {
    return new Error(
      `${t('error.scriptsAllFailed')}\n${failures
        .map((failure) => t('cmd.testSourcesFailedLine', { name: failure.name, message: failure.message }))
        .join('\n')}`
    )
  }
  return new Error(t('error.noEnabledScripts'))
}

// 供歌曲列表的下载按钮调用：传入选定音质，直接写入默认下载目录
export const downloadMusicCommand = async (input: unknown, qualityArg?: unknown, dirArg?: unknown, taskIdArg?: unknown) => {
  // 宿主把调用参数整体作为第一个参数传入，这里兼容两种形态
  const rawInput = Array.isArray(input) ? input[0] : input
  const rawQuality = qualityArg ?? (Array.isArray(input) ? input[1] : undefined)
  const rawDir = dirArg ?? (Array.isArray(input) ? input[2] : undefined)
  const rawTaskId = taskIdArg ?? (Array.isArray(input) ? input[3] : undefined)
  const taskId = typeof rawTaskId === 'string' ? rawTaskId.trim() : ''
  if (taskId) canceledTasks.delete(taskId)
  const checkCanceled = () => {
    if (isTaskCanceled(taskId)) throw new DownloadCanceledError()
  }
  const musicInfo = normalizeIncomingMusicInfo(rawInput)
  if (!musicInfo) throw new Error(t('error.invalidMusicInfo'))
  const config = await getDownloadConfig()
  // 批量下载可临时指定文件夹，不写入扩展设置；未指定时用默认下载目录
  const targetDir = typeof rawDir === 'string' && rawDir.trim() ? rawDir.trim() : config.downloadDir
  const quality = normalizeQuality(rawQuality) ?? normalizeQuality(config.quality) ?? DEFAULT_QUALITY
  updateProgress(taskId, { phase: 'resolving', progress: 3, received: 0, total: 0 })
  checkCanceled()
  await ensureScriptsLoaded()
  checkCanceled()
  if (!scripts.length) throw noSourceError()
  if (!musicInfo.meta.musicId) await fillWyIdByKeyword(musicInfo)
  checkCanceled()
  let resolved: Awaited<ReturnType<typeof resolveDownload>>
  try {
    resolved = await resolveDownload(musicInfo, quality)
  } catch (error) {
    if (error instanceof DownloadCanceledError) throw error
    throw new Error(t('error.resolveUrlFailed', { name: musicInfo.name, message: (error as Error).message }))
  }
  checkCanceled()
  const fileName = `${buildBaseName(musicInfo, config.fileNameFormat)}.${resolved.ext}`
  const estimatedTotal = estimateAudioBytes(musicInfo, resolved.quality)
  updateProgress(taskId, { phase: 'downloading', progress: 5, received: 0, total: estimatedTotal })
  let audio: { base64: string; size: number }
  try {
    audio = await fetchAudio(
      resolved.url,
      (received, total) => {
        const whole = total || estimatedTotal
        const progress = whole > 0 ? 5 + Math.round(Math.min(1, received / whole) * 90) : -1
        updateProgress(taskId, { phase: 'downloading', progress, received, total: whole })
      },
      () => isTaskCanceled(taskId)
    )
  } catch (error) {
    if (error instanceof DownloadCanceledError) {
      if (taskId) updateProgress(taskId, { phase: 'paused' })
      throw error
    }
    throw new Error(t('error.downloadFailed', { name: musicInfo.name, message: (error as Error).message }))
  }
  checkCanceled()
  updateProgress(taskId, { phase: 'saving', progress: 97, received: audio.size, total: audio.size })

  let savePath: string
  if (targetDir) {
    savePath = await app.writeSaveDialogFile(targetDir, fileName, audio.base64, 'base64').catch((error) => {
      throw new Error(t('error.saveFailed', { message: (error as Error).message }))
    })
  } else {
    const vdir = await app.showSaveDialog({
      title: t('dialog.saveTitle'),
      saveLabel: t('dialog.saveLabel'),
      defaultFileName: fileName,
      filters: { 音频文件: [...AUDIO_EXTENSIONS] },
    })
    if (!vdir) throw new Error(t('error.downloadCanceled'))
    savePath = await app.writeSaveDialogFile(vdir, '', audio.base64, 'base64').catch((error) => {
      throw new Error(t('error.saveFailed', { message: (error as Error).message }))
    })
  }
  updateProgress(taskId, { phase: 'done', progress: 100, received: audio.size, total: audio.size })
  console.log(
    `[download] ${musicInfo.name} - ${musicInfo.singer} (${resolved.quality}, ${resolved.scriptName}) -> ${savePath} (${formatDisplaySize(audio.size / 1024 / 1024)}MB)`
  )
  return {
    path: savePath,
    fileName,
    quality: resolved.quality,
    size: audio.size,
  }
}

const SOURCE_PROBE_SONG = {
  id: 'wy_186016',
  name: '晴天',
  singer: '周杰伦',
  interval: '04:29',
  isLocal: false,
  meta: {
    musicId: '186016',
    albumName: '叶惠美',
    source: 'wy',
    qualitys: {},
  },
} as unknown as AnyListen_API.MusicInfoOnline

const withTimeout = <T>(promise: Promise<T>, timeout: number, message: string): Promise<T> =>
  Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(message)), timeout)
    }),
  ])

export const testSourcesCommand = async () => {
  await ensureScriptsLoaded()
  const enabledIds = await getEnabledScriptIds()
  const infos = await getScriptInfos()
  if (!infos.length) {
    await showModal(t('cmd.testSourcesTitle'), t('cmd.testSourcesEmpty'))
    return { total: 0, ok: 0, bad: 0 }
  }
  const failureMap = new Map(getLoadFailures().map((f) => [f.id, f.message]))
  const results: Record<string, { ok: boolean; error?: string; skipped?: boolean; note?: string }> = {}
  const queue = infos.filter((info) => enabledIds.includes(info.id))
  const probeOne = async (info: (typeof infos)[number]) => {
    const script = scripts.find((s) => s.id === info.id)
    if (!script) {
      results[info.id] = { ok: false, error: failureMap.get(info.id) || t('cmd.testSourcesNotInited') }
      return
    }
    if (!script.sources || !Object.keys(script.sources).length) {
      results[info.id] = { ok: false, error: t('cmd.testSourcesNoPlatforms') }
      return
    }
    try {
      const probe = await withTimeout(probeScript(info.id, SOURCE_PROBE_SONG, '128k'), 30_000, t('cmd.testSourcesTimeout'))
      if (probe.skipped) {
        results[info.id] = { ok: true, skipped: true, note: t('cmd.testSourcesSkipProbe') }
      } else {
        results[info.id] = { ok: true, skipped: false }
      }
    } catch (error) {
      results[info.id] = { ok: false, error: (error as Error).message || String(error) }
    }
  }
  const MAX_PROBE_CONCURRENCY = 20
  const workerCount = Math.min(MAX_PROBE_CONCURRENCY, queue.length)
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (queue.length) {
        const info = queue.shift()
        if (!info) break
        await probeOne(info)
      }
    })
  )
  const updated = await updateScriptHealth(results)
  const lines: string[] = []
  let okCount = 0
  let badCount = 0
  for (const info of updated) {
    const name = info.name || info.fileName
    const enabled = enabledIds.includes(info.id)
    const result = results[info.id]
    if (!enabled) {
      lines.push(t('cmd.testSourcesDisabledLine', { name, desc: info.health === 'bad' ? `❗ ${info.healthError || ''}` : '' }))
      continue
    }
    if (result && result.ok) {
      okCount++
      const sources = scripts.find((s) => s.id === info.id)?.sources
      const sourceText = sources
        ? Object.entries(sources)
            .map(([source, qualities]) => `${source}(${qualities.join('/')})`)
            .join('; ')
        : ''
      lines.push(t('cmd.testSourcesOkLine', { name, sources: [sourceText, result.note].filter(Boolean).join(' · ') }))
    } else {
      badCount++
      lines.push(t('cmd.testSourcesBadLine', { name, message: (result && result.error) || info.healthError || 'unknown error' }))
    }
  }
  await showModal(
    t('cmd.testSourcesTitle'),
    t('cmd.testSourcesBody', {
      count: enabledIds.length,
      ok: okCount,
      bad: badCount,
      list: lines.join('\n') || t('cmd.testSourcesEmpty'),
    }),
    undefined,
    true
  )
  return { total: enabledIds.length, ok: okCount, bad: badCount }
}