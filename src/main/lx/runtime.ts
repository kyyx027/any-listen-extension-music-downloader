import { createMessage2Call } from 'message2call'

import { EXTENSION, QUALITY_ORDER, SCRIPT_INIT_TIMEOUT } from '../shared/constants'
import { app, console, createIsolateContext, t } from '../shared/hostAPI'
import { verifyUrl } from '../shared/utils'

import { exposeObject } from './exposeObject'

interface LoadedScript {
  id: string
  info: LXScriptInfoFull
  destroy: () => Promise<void>
  getMusicUrl: (musicInfo: unknown, type: string) => Promise<string>
  setEnabledSourceLogout: (enabled: boolean) => Promise<void>
  sources: Record<string, string[]> | null
}

type InitResult = { ok: true } | { ok: false; error: string }

const createIsolate = async (scriptInfo: LXScriptInfoFull) => {
  let sources: Record<string, string[]> | null = null
  let initResolve: ((result: InitResult) => void) | null = null
  let initSettled = false
  const initPromise = new Promise<InitResult>((resolve) => {
    initResolve = resolve
  })
  const settleInit = (result: InitResult) => {
    if (initSettled) return
    initSettled = true
    initResolve?.(result)
  }
  const scriptName = scriptInfo.name || scriptInfo.fileName

  const msg2call = createMessage2Call<IPCIsolateObject>({
    exposeObj: {
      ...exposeObject,
      async inited(info: Record<string, string[]> | null, status: boolean | null, errorMessage?: string) {
        if (status === true || status == null) {
          sources = info
          console.log(
            `[${scriptName}] Init successfully: ${Object.entries(info || {})
              .map(([k, v]) => `${k}: ${v.join('|')}`)
              .join('; ')}`
          )
          settleInit({ ok: true })
        } else {
          const error = errorMessage || 'Unknown error'
          console.error(`[${scriptName}] Init failed: ${JSON.stringify(info)}${errorMessage ? `\nError: ${errorMessage}` : ''}`)
          settleInit({ ok: false, error })
        }
      },
      async showUpdateAlert(log: unknown, url?: string) {
        const text = typeof log === 'string' ? log : JSON.stringify(log)
        console.log(`[${scriptName}] Update available:\n${text}${url ? `\nUpdate URL: ${url}` : ''}`)
        void app.showMessage(t('isolate.updateAvailable', { name: scriptName, log: text }), { modal: false }).catch(() => {})
      },
    },
    sendMessage(data) {
      void isolate.sendMessage(data)
    },
    isSendErrorStack: true,
    timeout: 0,
  })
  const isolate = await createIsolateContext((data) => {
    msg2call.message(data)
  })

  await isolate.runFile(`${EXTENSION.extensionDir}/resources/isolate-preload.js`)

  return {
    runScript: async (code: string) => isolate.run(code),
    destroy: async () => isolate.destroy(),
    remote: msg2call.remote,
    waitInit: async (timeout: number): Promise<InitResult> => {
      return new Promise<InitResult>((resolve) => {
        const timer = setTimeout(() => {
          settleInit({ ok: false, error: t('error.scriptInitTimeout', { name: scriptName }) })
        }, timeout)
        void initPromise.then((result) => {
          clearTimeout(timer)
          resolve(result)
        })
      })
    },
    get sources() {
      return sources
    },
  }
}

const toLXMusicInfo = (minfo: AnyListen_API.MusicInfoOnline): Record<string, unknown> => {
  const oInfo: Record<string, unknown> = {
    name: minfo.name,
    singer: minfo.singer,
    source: minfo.meta.source,
    songmid: minfo.meta.musicId,
    interval: minfo.interval,
    albumName: minfo.meta.albumName,
    albumId: minfo.meta.albumId,
    typeUrl: {},
  }
  oInfo.types = Object.fromEntries(
    (Object.entries(minfo.meta.qualitys ?? {}) as Array<[string, { sizeStr?: string | null; [key: string]: unknown }]>).map(
      ([key, { sizeStr, ...val }]) => [key, sizeStr == null ? val : { ...val, size: sizeStr }]
    )
  )
  return oInfo
}

export const scripts: LoadedScript[] = []

export const loadScript = async (id: string, scriptInfo: LXScriptInfoFull, script: string, enabledSourceLogout: boolean) => {
  const isolate = await createIsolate(scriptInfo)
  try {
    await isolate.remote.setEnabledSourceLogout(enabledSourceLogout)
    await isolate.remote.setupEnv(scriptInfo, script)
    await isolate.runScript(script)
    const result = await isolate.waitInit(SCRIPT_INIT_TIMEOUT)
    if (!result.ok) throw new Error(t('error.scriptInitFailed', { name: scriptInfo.name || scriptInfo.fileName, message: result.error }))
  } catch (error) {
    await isolate.destroy().catch(() => {})
    throw error
  }
  const scriptItem: LoadedScript = {
    id,
    info: scriptInfo,
    destroy: async () => {
      const index = scripts.findIndex((s) => s.id === id)
      if (index > -1) scripts.splice(index, 1)
      await isolate.destroy()
    },
    getMusicUrl: async (musicInfo, type) => {
      return isolate.remote.getMusicUrl(musicInfo, type)
    },
    setEnabledSourceLogout: async (enabled) => {
      await isolate.remote.setEnabledSourceLogout(enabled)
    },
    get sources() {
      return isolate.sources
    },
  }
  scripts.push(scriptItem)
  return scriptItem
}

const getTargetScriptByQuality = (musicInfo: AnyListen_API.MusicInfoOnline, type: AnyListen_API.Quality, excludeIds: string[]) => {
  const targetScript = scripts.find((s) => s.sources?.[musicInfo.meta.source]?.includes(type) && !excludeIds.includes(s.id))
  if (targetScript) return [targetScript, type] as const
  const idx = QUALITY_ORDER.indexOf(type) - 1
  if (idx < 0) throw new Error(t('error.noSourceForSong'))
  return getTargetScriptByQuality(musicInfo, QUALITY_ORDER[idx], excludeIds)
}

export const getMusicUrl = async (
  musicInfo: AnyListen_API.MusicInfoOnline,
  type: string,
  excludeIds: string[] = []
): Promise<{ url: string; quality: string; scriptName: string }> => {
  if (!scripts.length) throw new Error(t('error.noEnabledScripts'))
  const [targetScript, targetType] = getTargetScriptByQuality(musicInfo, type as AnyListen_API.Quality, excludeIds)
  try {
    let url = await targetScript.getMusicUrl(toLXMusicInfo(musicInfo), targetType)
    if (typeof url !== 'string' || !/^https?:\/\//.test(url)) throw new Error('Invalid url')
    url = await verifyUrl(url)
    return {
      url,
      quality: targetType,
      scriptName: targetScript.info.name || targetScript.info.fileName,
    }
  } catch (error) {
    console.error(
      `[${targetScript.info.name || targetScript.info.fileName} - ${musicInfo.name}(${musicInfo.meta.source}, type: ${targetType})] ${(error as Error).message}`
    )
    return getMusicUrl(musicInfo, type, [...excludeIds, targetScript.id])
  }
}

export const updateEnabledSourceLogout = async (enabled: boolean) => {
  for (const script of scripts) {
    await script.setEnabledSourceLogout(enabled).catch(() => {})
  }
}

export const destroyAllScripts = async () => {
  const list = [...scripts]
  scripts.length = 0
  for (const script of list) {
    await script.destroy().catch(() => {})
  }
}

export const probeScript = async (scriptId: string, musicInfo: AnyListen_API.MusicInfoOnline, type: string) => {
  const script = scripts.find((s) => s.id === scriptId)
  if (!script) return { ok: false, skipped: true, error: '' }
  const qualities = script.sources?.[musicInfo.meta.source]
  if (!qualities || !qualities.length) return { ok: true, skipped: true, error: '' }
  let targetType = type
  if (!qualities.includes(targetType)) {
    const idx = QUALITY_ORDER.indexOf(type as AnyListen_API.Quality)
    targetType = ''
    for (let i = idx; i >= 0; i--) {
      if (qualities.includes(QUALITY_ORDER[i])) {
        targetType = QUALITY_ORDER[i]
        break
      }
    }
    if (!targetType) targetType = qualities[0]
  }
  const url = await script.getMusicUrl(toLXMusicInfo(musicInfo), targetType as AnyListen_API.Quality)
  if (typeof url !== 'string' || !/^https?:\/\//.test(url)) throw new Error('Invalid url')
  await verifyUrl(url)
  return { ok: true, skipped: false, error: '', quality: targetType }
}

export const getScriptsStatus = () => {
  return scripts.map((s) => ({
    name: s.info.name || s.info.fileName,
    sources: s.sources,
  }))
}