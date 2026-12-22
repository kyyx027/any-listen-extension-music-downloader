export const EXTENSION = {
  storageDir: '@storage',
  extensionDir: '@root',
} as const

export const SCRIPTS_DIR = 'scripts'

export const DEFAULT_QUALITY = '320k'

export const QUALITY_ORDER: AnyListen_API.Quality[] = ['128k', '192k', '320k', 'wav', 'flac', 'flac24bit', 'dolby', 'master']

export const SCRIPT_INIT_TIMEOUT = 15_000

// 音频经 base64 字符串在 IPC 中传输，过大的文件会占用大量内存，这里设置上限
export const MAX_AUDIO_SIZE = 160 * 1024 * 1024

export const AUDIO_EXTENSIONS = ['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'ape', 'wma'] as const

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/69.0.3497.100 Safari/537.36'