import { configuration, crypto, storage, t } from '../shared/hostAPI'
import { SCRIPTS_DIR } from '../shared/constants'

const INFO_NAMES = {
  name: 24,
  description: 36,
  author: 56,
  homepage: 1024,
  version: 36,
} as const

const matchInfo = (scriptInfo: string) => {
  const infoArr = scriptInfo.split(/\r?\n/)
  const rxp = /^\s?\*\s?@(\w+)\s(.+)$/
  const infos: Partial<Record<keyof typeof INFO_NAMES, string>> = {}
  for (const info of infoArr) {
    const result = rxp.exec(info)
    if (!result) continue
    const key = result[1] as keyof typeof INFO_NAMES
    if (INFO_NAMES[key] == null) continue
    infos[key] = result[2].trim()
  }

  for (const [key, len] of Object.entries(INFO_NAMES) as Array<
    { [K in keyof typeof INFO_NAMES]: [K, (typeof INFO_NAMES)[K]] }[keyof typeof INFO_NAMES]
  >) {
    infos[key] ||= ''
    if (infos[key].length > len) infos[key] = `${infos[key].substring(0, len)}...`
  }

  return infos as Record<keyof typeof INFO_NAMES, string>
}

const parseScriptInfo = (script: string) => {
  const result = /^\/\*[\S|\s]+?\*\//.exec(script)
  if (!result) throw new Error(t('error.parseScriptInfoFailed'))

  const scriptInfo = matchInfo(result[0])
  return scriptInfo
}

const parseScript = async (fileName: string, scriptRaw: string): Promise<LXScriptInfoFull> => {
  const scriptInfo = parseScriptInfo(scriptRaw)
  const md5 = await crypto.md5(scriptRaw.trim())
  scriptInfo.name ||= fileName
  const desc = `${scriptInfo.version ? `${scriptInfo.version.startsWith('v') ? '' : 'v'}${scriptInfo.version}` : ''}${scriptInfo.author ? `@${scriptInfo.author}` : ''}`
  return {
    id: md5,
    ...scriptInfo,
    allowShowUpdateAlert: true,
    fileName,
    fileDesc: `${desc ? `[${desc}]` : ''}${scriptInfo.description ? ` ${scriptInfo.description}` : ''}`.trim(),
  }
}

export const getScriptInfos = async (): Promise<LXScriptInfoFull[]> => {
  return (await configuration.getConfigs<[LXScriptInfoFull[]]>(['importedScriptSources']))[0] ?? []
}

export const addScript = async (fileName: string, scriptRaw: string) => {
  const apiInfo = await parseScript(fileName, scriptRaw)
  const infos = await getScriptInfos()
  const targetInfo = infos.find((info) => info.id === apiInfo.id)
  if (targetInfo) throw new Error(t('error.duplicateScript', { fileName, name: targetInfo.name }))
  infos.push(apiInfo)
  await storage.writeFile(`${SCRIPTS_DIR}/${apiInfo.id}`, scriptRaw)
  await configuration.setConfigs({ importedScriptSources: infos })
  return apiInfo
}

export const getScript = async (id: string) => {
  return storage.readFile(`${SCRIPTS_DIR}/${id}`, 'utf-8')
}

export const checkFiles = async (infos: LXScriptInfoFull[]) => {
  const files = await storage.listFiles(SCRIPTS_DIR).catch(() => [] as string[])
  const ids = infos.map((info) => info.id)
  const removedFiles = files.filter((f) => !ids.includes(f))
  for (const file of removedFiles) {
    await storage.removeFile(`${SCRIPTS_DIR}/${file}`).catch(() => {})
  }
}