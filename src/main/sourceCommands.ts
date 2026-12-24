import { addScript } from './lx/sourceManage'
import { invalidateScripts } from './lx/manager'
import { app, configuration, console, request, t } from './shared/hostAPI'

const notify = (message: string) => {
  void app.showMessage(message, { modal: false }).catch(() => {})
}

const showError = async (message: string) => {
  try {
    await app.showMessage(message, {
      title: t('result.errorTitle'),
      modal: true,
      buttons: [{ text: t('dialog.ok') }],
    })
  } catch {
    // ignore
  }
}

const getFileNameFromPath = (path: string) => {
  const index = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return index > -1 ? path.substring(index + 1) : path
}

const getDirFromPath = (path: string) => {
  const index = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return index > 0 ? path.substring(0, index) : ''
}

const getFileNameFromUrl = (url: string) => {
  const match = /^https?:\/\/[^/?#]+([^?#]*)/i.exec(url)
  const pathname = match?.[1] ?? ''
  const name = getFileNameFromPath(pathname)
  return name || 'remote-source.js'
}

export const addLocalSourceCommand = async () => {
  const [lastDir] = await configuration.getConfigs<[string | undefined]>(['lastSourceDir'])
  const options: Parameters<typeof app.showOpenDialog>[0] & { defaultPath?: string } = {
    title: t('dialog.addLocalTitle'),
    openLabel: t('dialog.openLabel'),
    canSelectFiles: true,
    canSelectMany: true,
    filters: { 'LX 音源脚本': ['js'] },
  }
  if (typeof lastDir === 'string' && lastDir.trim()) options.defaultPath = lastDir.trim()
  const paths = await app.showOpenDialog(options)
  if (!paths.length) return
  const lastSelectedDir = getDirFromPath(paths[0])
  if (lastSelectedDir) {
    await configuration.setConfigs({ lastSourceDir: lastSelectedDir }).catch(() => {})
  }
  let okCount = 0
  const addedNames: string[] = []
  const failures: string[] = []
  for (const path of paths) {
    const fileName = getFileNameFromPath(path)
    try {
      const script = await app.readOpenDialogFile(path, 'utf-8')
      const info = await addScript(fileName, script)
      okCount++
      addedNames.push(info.name || fileName)
    } catch (error) {
      console.error(error)
      failures.push(t('error.addLocalSourceFailed', { name: fileName, message: (error as Error).message }))
    }
  }
  if (okCount) invalidateScripts()
  if (!failures.length) {
    notify(t('toast.sourcesAdded', { count: okCount, names: addedNames.slice(0, 3).join('、') + (addedNames.length > 3 ? ' 等' : '') }))
    return
  }
  const body = [t('toast.sourcesImportSummary', { ok: okCount, fail: failures.length }), ...failures.slice(0, 15)]
  if (failures.length > 15) body.push(t('result.batchMoreLines', { count: failures.length - 15 }))
  await showError(body.join('\n'))
}

export const addRemoteSourceCommand = async () => {
  let url = ''
  try {
    url = await app.showInputDialog({
      title: t('dialog.addRemoteTitle'),
      prompt: t('dialog.addRemotePrompt'),
      placeholder: t('dialog.addRemotePlaceholder'),
      validateInput: async (value) =>
        /^https?:\/\/\S+$/i.test(value.trim()) ? '' : t('error.invalidRemoteSource'),
    })
  } catch {
    return
  }
  url = (url ?? '').trim()
  if (!url) return
  const fileName = getFileNameFromUrl(url)
  try {
    const resp = await request(url, { timeout: 30_000 })
    const script = typeof resp.body === 'string' ? resp.body : ''
    if (!script) throw new Error('empty response')
    const info = await addScript(fileName, script)
    invalidateScripts()
    notify(t('toast.scriptAdded', { name: info.name || fileName }))
  } catch (error) {
    console.error(error)
    await showError(t('error.addRemoteSourceFailed', { message: (error as Error).message }))
  }
}