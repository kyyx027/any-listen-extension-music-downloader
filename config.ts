import type { ExtensionConfig } from '@any-listen/extension-kit/config'

import pkg from './package.json' with { type: 'json' }

const config: ExtensionConfig = {
  id: 'music-downloader',
  name: '音乐下载器',
  description: '{description}',
  version: pkg.version,
  license: pkg.license,
  author: pkg.author,
  target_engine: '1.3.1',
  categories: [],
  tags: ['download'],
  icon: './resources/icon.png',
  grant: ['internet', 'isolate_context'],
  contributes: {
    settings: [
      {
        field: 'downloadActions',
        name: '{settings.downloadActions}',
        description: '{settings.downloadActionsDescription}',
        type: 'configCheckbox',
        enumConfigFiled: 'downloadActionItems',
        enumFiled: 'id',
        enumNameFiled: 'name',
        actionCommands: ['downloadSong', 'downloadSongs'],
        actionCommandNames: ['{settings.downloadSong}', '{settings.downloadSongs}'],
      },
      {
        field: 'downloadDir',
        name: '{settings.downloadDir}',
        description: '{settings.downloadDirDescription}',
        type: 'input',
        default: '%USERPROFILE%\\Music\\AnyListen',
      },
      {
        field: 'quality',
        name: '{settings.quality}',
        description: '{settings.qualityDescription}',
        type: 'selection',
        default: '320k',
        enum: ['flac24bit', 'flac', '320k', '128k'],
        enumName: ['{quality.flac24bit}', '{quality.flac}', '{quality.320k}', '{quality.128k}'],
      },
      {
        field: 'fileNameFormat',
        name: '{settings.fileNameFormat}',
        description: '{settings.fileNameFormatDescription}',
        type: 'input',
        default: '{name} - {singer}',
      },
      {
        field: 'maxConcurrentDownloads',
        name: '{settings.maxConcurrentDownloads}',
        description: '{settings.maxConcurrentDownloadsDescription}',
        type: 'selection',
        default: '2',
        enum: ['1', '2', '3'],
        enumName: ['{settings.concurrent1}', '{settings.concurrent2}', '{settings.concurrent3}'],
      },
      {
        field: 'enabledScripts',
        name: '{settings.enabledScripts}',
        description: '{settings.enabledScriptsDescription}',
        type: 'configCheckboxMultiple',
        enumConfigFiled: 'importedScriptSources',
        enumFiled: 'id',
        enumNameFiled: 'name',
        enumDescriptionFiled: 'fileDesc',
        removeable: true,
        actionCommands: ['addLocalSource', 'addRemoteSource', 'testSources'],
        actionCommandNames: ['{settings.addLocalSource}', '{settings.addRemoteSource}', '{settings.testSources}'],
      },
      {
        field: 'enabledSourceLogout',
        name: '{settings.enabledSourceLogout}',
        description: '{settings.enabledSourceLogoutDescription}',
        type: 'boolean',
        default: false,
      },
    ],
    commands: [
      {
        command: 'downloadSong',
        name: '{command.downloadSongName}',
        description: '{command.downloadSongDescription}',
      },
      {
        command: 'downloadSongs',
        name: '{command.downloadSongsName}',
        description: '{command.downloadSongsDescription}',
      },
      {
        command: 'addLocalSource',
        name: '{command.addLocalSourceName}',
        description: '{command.addLocalSourceDescription}',
      },
      {
        command: 'addRemoteSource',
        name: '{command.addRemoteSourceName}',
        description: '{command.addRemoteSourceDescription}',
      },
      {
        command: 'testSources',
        name: '{command.testSourcesName}',
        description: '{command.testSourcesDescription}',
      },
      {
        command: 'downloadMusic',
        name: '{command.downloadMusicName}',
        description: '{command.downloadMusicDescription}',
        hidden: true,
      },
      {
        command: 'downloadProgress',
        name: '{command.downloadProgressName}',
        description: '{command.downloadProgressDescription}',
        hidden: true,
      },
      {
        command: 'cancelDownload',
        name: '{command.cancelDownloadName}',
        description: '{command.cancelDownloadDescription}',
        hidden: true,
      },
    ],
  },
  buildConfig: {
    isIsolateMode: true,
  },
}

export default config