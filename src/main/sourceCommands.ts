import { addScript } from './lx/sourceManage'
import { invalidateScripts } from './lx/manager'
import { app, console, request, t } from './shared/hostAPI'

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
  const index = path.lastIndexOf('/')
  return index > -1 ? path.substring(index + 1) : path
}

const getFileNameFromUrl = (url: string) => {
  const match = /^https?:\/\/[^/?#]+([^?#]*)/i.exec(url)
  const pathname = match?.[1] ?? ''
  const name = getFileNameFromPath(pathname)
  return name || 'remote-source.js'
}

export const addLocalSourceCommand = async () => {
  const paths = await app.showOpenDialog({
    title: t('dialog.addLocalTitle'),
    openLabel: t('dialog.openLabel'),
    canSelectFiles: true,
  })
  if (!paths.length) return
  const path = paths[0]
  const fileName = getFileNameFromPath(path)
  try {
    const script = await app.readOpenDialogFile(path, 'utf-8')
    const info = await addScript(fileName, script)
    invalidateScripts()
    notify(t('toast.scriptAdded', { name: info.name || fileName }))
  } catch (error) {
    console.error(error)
    await showError(t('error.addLocalSourceFailed', { name: fileName, message: (error as Error).message }))
  }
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