import { cancelDownloadCommand, downloadMusicCommand, downloadSongCommand, downloadSongsCommand, getDownloadProgressCommand, testSourcesCommand } from './downloader'
import { command, console } from './shared/hostAPI'
import { addLocalSourceCommand, addRemoteSourceCommand } from './sourceCommands'

export const init = () => {
  const register = (name: string, handler: (...args: unknown[]) => Promise<unknown>) => {
    void command
      .registerCommand(name, async (...args) => {
        console.log(`[command] ${name}`, args)
        return handler(...args)
      })
      .catch((error) => {
        console.error(`register command ${name} failed:`, error)
      })
  }
  register('downloadSong', downloadSongCommand)
  register('downloadSongs', downloadSongsCommand)
  register('downloadMusic', downloadMusicCommand)
  register('downloadProgress', getDownloadProgressCommand)
  register('cancelDownload', cancelDownloadCommand)
  register('addLocalSource', addLocalSourceCommand)
  register('addRemoteSource', addRemoteSourceCommand)
  register('testSources', testSourcesCommand)
}