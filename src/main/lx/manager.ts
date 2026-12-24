import { configuration, console } from '../shared/hostAPI'
import { getScriptInfos, getScript, checkFiles } from './sourceManage'
import { destroyAllScripts, loadScript, updateEnabledSourceLogout } from './runtime'

let currentSignature: string | null = null
let currentSourceSignature: string | null = null
let currentTask: Promise<void> | null = null
let loadFailures: Array<{ id: string; name: string; message: string }> = []

interface ExtensionConfigs {
  enabledScripts?: string[]
  enabledSourceLogout?: boolean
  importedScriptSources?: LXScriptInfoFull[]
}

export const getConfigs = async (): Promise<ExtensionConfigs> => {
  const [enabledScripts, enabledSourceLogout, importedScriptSources] = await configuration.getConfigs<
    [ExtensionConfigs['enabledScripts'], ExtensionConfigs['enabledSourceLogout'], ExtensionConfigs['importedScriptSources']]
  >(['enabledScripts', 'enabledSourceLogout', 'importedScriptSources'])
  return {
    enabledScripts: Array.isArray(enabledScripts) ? enabledScripts : [],
    enabledSourceLogout: !!enabledSourceLogout,
    importedScriptSources: Array.isArray(importedScriptSources) ? importedScriptSources : [],
  }
}

export const getEnabledScriptIds = async (): Promise<string[]> => {
  const [enabledScripts] = await configuration.getConfigs<[string[] | undefined]>(['enabledScripts'])
  return Array.isArray(enabledScripts) ? enabledScripts : []
}

const getSourceSignature = (enabledIds: string[], infos: LXScriptInfoFull[]) =>
  enabledIds
    .map((id) => {
      const info = infos.find((item) => item.id === id)
      return info ? `${id}:${info.fileName}` : `${id}:missing`
    })
    .join('|')

export const invalidateScripts = () => {
  currentSignature = null
  currentSourceSignature = null
}

export const ensureScriptsLoaded = async (): Promise<void> => {
  const enabledIds = await getEnabledScriptIds()
  const configs = await getConfigs()
  const infos = configs.importedScriptSources ?? []
  const signature = enabledIds.join('|')
  const sourceSignature = getSourceSignature(enabledIds, infos)
  if (currentSignature === signature && currentSourceSignature === sourceSignature) {
    if (currentTask) await currentTask
    return
  }
  currentSignature = signature
  currentSourceSignature = sourceSignature
  const task = (async () => {
    await destroyAllScripts()
    loadFailures = []
    if (!enabledIds.length) return
    for (const id of enabledIds) {
      const info = infos.find((item) => item.id === id)
      if (!info) continue
      const name = info.name || info.fileName
      try {
        const script = await getScript(id)
        if (!script) throw new Error('Script file not found')
        await loadScript(id, info, script, !!configs.enabledSourceLogout)
      } catch (error) {
        const message = (error as Error).message
        loadFailures.push({ id, name, message })
        console.error(`[${name}] ${message}`)
      }
    }
  })()
  currentTask = task
  try {
    await task
  } finally {
    if (currentTask === task) currentTask = null
  }
}

export const getLoadFailures = () => loadFailures

export const handleConfigChanged = async (keys: string[]): Promise<void> => {
  if (keys.includes('enabledScripts')) {
    invalidateScripts()
    return
  }
  if (keys.includes('enabledSourceLogout')) {
    const [enabled] = await configuration.getConfigs<[boolean | undefined]>(['enabledSourceLogout'])
    await updateEnabledSourceLogout(!!enabled)
  }
  if (keys.includes('importedScriptSources')) {
    const infos = await getScriptInfos()
    await checkFiles(infos)
    const enabledIds = await getEnabledScriptIds()
    if (currentSourceSignature !== getSourceSignature(enabledIds, infos)) invalidateScripts()
  }
}