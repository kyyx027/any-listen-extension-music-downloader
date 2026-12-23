(() => {
  'use strict'
  if (window.__alxDownloadUI) return
  window.__alxDownloadUI = true

  const EXT_ID = 'music-downloader'
  const COMMAND = EXT_ID + ':downloadMusic'
  const DEFAULT_DIR_TEXT = '%USERPROFILE%\\Music\\AnyListen'
  const ZH_LOCALE = (document.documentElement.lang || navigator.language || '').toLowerCase().startsWith('zh')
  const TXT = {
    download: ZH_LOCALE ? '下载' : 'Download',
    dialogTitle: ZH_LOCALE ? '下载歌曲' : 'Download song',
    chooseQuality: ZH_LOCALE ? '选择音质' : 'Choose quality',
    saving: ZH_LOCALE ? '保存到：' : 'Save to: ',
    change: ZH_LOCALE ? '更改…' : 'Change...',
    changeTitle: ZH_LOCALE ? '选择默认下载目录' : 'Choose default download folder',
    dirChanged: ZH_LOCALE ? '默认下载目录已改为：' : 'Default download folder changed to: ',
    dirChangeFailed: ZH_LOCALE ? '修改下载目录失败：' : 'Failed to change download folder: ',
    downloading: ZH_LOCALE ? '正在下载（{q}）…' : 'Downloading ({q})...',
    done: ZH_LOCALE ? '已下载：{file}\n保存到：{path}' : 'Downloaded: {file}\nSaved to: {path}',
    doneDegraded: ZH_LOCALE ? '已下载：{file}\n保存到：{path}\n（所选音质不可用，已自动降为 {q}）' : 'Downloaded: {file}\nSaved to: {path}\n(Chosen quality unavailable, fell back to {q})',
    extMissing: ZH_LOCALE ? '扩展「音乐下载器」未启用或未加载，请到 设置 → 扩展设置 启用后再试' : 'Extension "音乐下载器" is not enabled or loaded. Enable it in Settings → Extension settings',
    noInfo: ZH_LOCALE ? '无法读取这首歌的信息，请刷新列表后重试' : 'Cannot read song info, please refresh the list and retry',
    batchBtn: ZH_LOCALE ? '批量下载' : 'Batch download',
    batchExit: ZH_LOCALE ? '退出批量下载' : 'Exit batch download',
    selectSong: ZH_LOCALE ? '选择这首歌' : 'Select song',
    batchBar: ZH_LOCALE ? '已选 {n} 首' : '{n} selected',
    selectAll: ZH_LOCALE ? '全选' : 'Select all',
    unselectAll: ZH_LOCALE ? '取消全选' : 'Select none',
    startDownload: ZH_LOCALE ? '开始下载' : 'Download',
    exitBatch: ZH_LOCALE ? '退出' : 'Exit',
    batchDialogTitle: ZH_LOCALE ? '批量下载' : 'Batch download',
    batchChosen: ZH_LOCALE ? '已选 {n} 首' : '{n} songs selected',
    batchQualityHint: ZH_LOCALE ? '选择最高音质（某首歌没有该音质时自动降到下一等级）' : 'Choose the max quality (songs without it fall back to a lower level)',
    batchCount: ZH_LOCALE ? '{n}/{total} 首' : '{n}/{total} songs',
    batchProgress: ZH_LOCALE ? '正在下载 {i}/{n}：{name}' : 'Downloading {i}/{n}: {name}',
    stopDownload: ZH_LOCALE ? '停止下载' : 'Stop',
    stopping: ZH_LOCALE ? '正在停止，等当前歌曲完成…' : 'Stopping after current song...',
    batchStopped: ZH_LOCALE ? '已停止：成功 {ok} 首，失败 {fail} 首，共 {total} 首' : 'Stopped: {ok} ok, {fail} failed, {total} total',
    batchDone: ZH_LOCALE ? '下载完成：成功 {ok} 首，失败 {fail} 首' : 'Done: {ok} ok, {fail} failed',
    batchDoneAll: ZH_LOCALE ? '下载完成：{ok} 首全部成功' : 'Done: all {ok} downloaded',
    degraded: ZH_LOCALE ? '已降级为 {q}' : 'Fell back to {q}',
    batchEmpty: ZH_LOCALE ? '请先勾选要下载的歌曲' : 'Select songs first',
    batchPickTitle: ZH_LOCALE ? '选择批量下载的保存文件夹' : 'Choose a folder for the batch download',
    visibleOnly: ZH_LOCALE ? '当前列表未完整载入，仅选中了可见的 {n} 首' : 'List not fully loaded; selected {n} visible songs',
    downloadsNav: ZH_LOCALE ? '下载列表' : 'Downloads',
    downloadsTitle: ZH_LOCALE ? '下载列表' : 'Downloads',
    dlEmpty: ZH_LOCALE ? '暂无下载记录' : 'No downloads yet',
    stQueued: ZH_LOCALE ? '排队中' : 'Queued',
    stDownloading: ZH_LOCALE ? '正在下载' : 'Downloading',
    stDone: ZH_LOCALE ? '已完成' : 'Completed',
    stFailed: ZH_LOCALE ? '下载失败' : 'Failed',
    stInterrupted: ZH_LOCALE ? '已中断' : 'Interrupted',
    clearDone: ZH_LOCALE ? '清除已完成' : 'Clear completed',
    clearAll: ZH_LOCALE ? '清空列表' : 'Clear all',
    queuedToast: ZH_LOCALE ? '已加入后台下载队列，可在左侧「下载列表」查看进度' : 'Added to background downloads; check "Downloads" in the sidebar',
    batchQueued: ZH_LOCALE ? '已加入后台下载：{n} 首，可在左侧「下载列表」查看进度' : 'Added {n} songs to background downloads; check "Downloads" in the sidebar',
    playlistBtn: ZH_LOCALE ? '下载歌单' : 'Download playlist',
    playlistDialogTitle: ZH_LOCALE ? '下载歌单' : 'Download playlist',
    playlistChosen: ZH_LOCALE ? '歌单：{name}（{n} 首）' : '{name} ({n} songs)',
    playlistEmpty: ZH_LOCALE ? '当前歌单没有可下载的歌曲' : 'No downloadable songs in this playlist',
    playlistFolderLabel: ZH_LOCALE ? '将保存到歌单文件夹：{name}' : 'Will be saved into playlist folder: {name}',
    dlCountSummary: ZH_LOCALE ? '共 {n} 条 · 进行中 {active} 条' : '{n} records · {active} active',
    dlMeta: ZH_LOCALE ? '{q} · {path}' : '{q} · {path}',
    dlSize: ZH_LOCALE ? '已下载 {size}' : '{size} downloaded',
  }
  const QUALITY_LABELS = {
    master: ['母带 MASTER', 'Master'],
    dolby: ['杜比全景声', 'Dolby Atmos'],
    flac24bit: ['Hi-Res 无损 24bit', 'Hi-Res Lossless 24bit'],
    flac: ['无损 FLAC', 'Lossless FLAC'],
    wav: ['WAV 无损', 'Lossless WAV'],
    '320k': ['高品质 320K', 'High 320K'],
    '192k': ['较高 192K', 'Higher 192K'],
    '128k': ['标准 128K', 'Standard 128K'],
  }
  const QUALITY_DESC = ['master', 'dolby', 'flac24bit', 'flac', 'wav', '320k', '192k', '128k']
  const QUALITY_ASC = [...QUALITY_DESC].reverse()
  const DEFAULT_QUALITIES = ['flac', '320k', '128k']
  // 无歌曲体积信息时按常见 4 分钟歌曲估算的单曲体积（MB）
  const AVG_SIZE_MB = { master: 60, dolby: 50, flac24bit: 45, flac: 30, wav: 40, '320k': 10, '192k': 6, '128k': 4 }

  const parseSizeMB = (s) => {
    if (typeof s !== 'string') return 0
    const m = s.replace(/,/g, '').match(/([\d.]+)\s*(GB|MB|KB|B)/i)
    if (!m) return 0
    const v = parseFloat(m[1])
    if (!isFinite(v)) return 0
    const unit = m[2].toUpperCase()
    return unit === 'GB' ? v * 1024 : unit === 'MB' ? v : unit === 'KB' ? v / 1024 : v / 1048576
  }

  const fmtEstSize = (mb) => {
    if (!isFinite(mb) || mb <= 0) return ''
    if (mb >= 1024) return '≈' + (mb / 1024).toFixed(1) + 'GB'
    if (mb >= 10) return '≈' + Math.round(mb) + 'MB'
    return '≈' + mb.toFixed(1).replace(/\.0$/, '') + 'MB'
  }

  // 按目标音质计算整批预计体积：有该音质用该音质，没有则按实际会降级的等级估算
  const estimateBatchSizeMB = (infos, targetQ) => {
    const targetRank = QUALITY_ASC.indexOf(targetQ)
    let total = 0
    for (const it of infos) {
      const qs = it && it.meta && it.meta.qualitys && typeof it.meta.qualitys === 'object' ? it.meta.qualitys : null
      let eff = targetQ
      if (qs) {
        const keys = Object.keys(qs)
        if (keys.length) {
          let bestRank = -1
          for (const k of keys) {
            const r = QUALITY_ASC.indexOf(k)
            if (r >= 0 && r <= targetRank && r > bestRank) {
              bestRank = r
              eff = k
            }
          }
        }
      }
      const explicit = qs && qs[eff] && typeof qs[eff] === 'object' ? parseSizeMB(qs[eff].sizeStr) : 0
      total += explicit > 0 ? explicit : AVG_SIZE_MB[eff] || AVG_SIZE_MB['320k']
    }
    return total
  }

  const qualityLabel = (q) => {
    const pair = QUALITY_LABELS[q]
    if (pair) return ZH_LOCALE ? pair[0] : pair[1]
    return q
  }
  const fmt = (template, vars) => template.replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? String(vars[k]) : m))

  // ================= 收集渲染进程里出现过的歌曲列表 =================

  const capturedLists = []
  const MAX_CAPTURED = 20

  const isMusicInfoLike = (v) =>
    v && typeof v === 'object' && typeof v.name === 'string' && typeof v.singer === 'string' && v.meta && typeof v.meta === 'object'

  const looksLikeMusicArray = (arr) => {
    if (!Array.isArray(arr) || !arr.length || arr.length > 6000) return false
    if (!isMusicInfoLike(arr[0])) return false
    const mid = arr[Math.floor(arr.length / 2)]
    return isMusicInfoLike(mid)
  }

  const harvestList = (arr) => {
    if (capturedLists.some((item) => item.list === arr)) return
    capturedLists.unshift({ list: arr, time: Date.now() })
    if (capturedLists.length > MAX_CAPTURED) capturedLists.length = MAX_CAPTURED
  }

  const harvest = (value, seen, depth) => {
    if (!value || typeof value !== 'object' || depth > 4 || seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) {
      if (looksLikeMusicArray(value)) harvestList(value)
      return
    }
    for (const key of Object.keys(value)) {
      const child = value[key]
      if (child && typeof child === 'object') harvest(child, seen, depth + 1)
    }
  }

  const HOOK_METHODS = ['musicSearch', 'getListMusics', 'songlistDetail', 'topSongsDetail', 'findMusic']

  const hookIpc = () => {
    const td = window.testData
    if (!td || td.__alxHooked || typeof td.executeCommand !== 'function') return false
    td.__alxHooked = true
    for (const name of HOOK_METHODS) {
      const orig = td[name]
      if (typeof orig !== 'function') continue
      td[name] = function (...args) {
        const result = orig.apply(td, args)
        if (result && typeof result.then === 'function') {
          return result.then((res) => {
            try {
              harvest(res, new Set(), 0)
            } catch (err) {
              console.warn('[alx-dl] harvest failed', err)
            }
            return res
          })
        }
        return result
      }
    }
    return true
  }

  // ================= 提示条 =================

  let toastEl = null
  let toastTimer = 0
  const toast = (message, isError) => {
    if (!toastEl) {
      toastEl = document.createElement('div')
      toastEl.className = 'alx-dl-toast'
      document.body.appendChild(toastEl)
    }
    clearTimeout(toastTimer)
    toastEl.textContent = message
    toastEl.classList.toggle('alx-dl-toast-err', !!isError)
    toastEl.classList.remove('alx-dl-hide')
    toastTimer = window.setTimeout(
      () => {
        if (!toastEl) return
        toastEl.classList.add('alx-dl-hide')
      },
      isError ? 6000 : 3600
    )
  }

  // ================= 读取行数据 =================

  const readRowInfo = (row) => {
    const nameEl = row.querySelector(':scope > .name-cell .name')
    if (!nameEl) return null
    const name = (nameEl.getAttribute('aria-label') || nameEl.textContent || '').trim()
    if (!name) return null
    const cells = row.querySelectorAll(':scope > .list-item-cell')
    const singer = (cells[1] && cells[1].querySelector('[aria-label]') && cells[1].querySelector('[aria-label]').getAttribute('aria-label')) || ''
    const albumEl = cells[2] && cells[2].querySelector('[aria-label]')
    const album = (albumEl && albumEl.getAttribute('aria-label')) || ''
    const badge = row.querySelector(':scope > .name-cell .label .badge')
    const source = ((badge && badge.textContent) || '').trim()
    let index = -1
    const li = row.closest('li')
    if (li) {
      const top = parseFloat(li.style.top)
      const height = parseFloat(li.style.height) || li.offsetHeight
      if (Number.isFinite(top) && height > 0) index = Math.round(top / height)
    }
    return { name, singer, album, source, index }
  }

  const findMusicInfo = (row) => {
    const info = readRowInfo(row)
    if (!info) return null
    if (info.index >= 0) {
      for (const entry of capturedLists) {
        const item = entry.list[info.index]
        if (item && item.name === info.name && item.singer === info.singer) return item
      }
    }
    for (const entry of capturedLists) {
      const item = entry.list.find(
        (it) =>
          it &&
          it.name === info.name &&
          it.singer === info.singer &&
          (!info.album || !it.meta || !it.meta.albumName || it.meta.albumName === info.album)
      )
      if (item) return item
    }
    // 兜底：只带歌名/歌手，交给扩展按关键词补全
    return {
      id: '',
      name: info.name,
      singer: info.singer,
      interval: null,
      isLocal: false,
      meta: { musicId: '', albumName: info.album, source: info.source || 'wy' },
    }
  }

  const getQualities = (musicInfo) => {
    const qs = musicInfo && musicInfo.meta && musicInfo.meta.qualitys
    const keys = qs && typeof qs === 'object' ? Object.keys(qs) : []
    const ordered = QUALITY_DESC.filter((q) => keys.includes(q))
    const extra = keys.filter((q) => !ordered.includes(q))
    const list = ordered.length ? [...ordered, ...extra] : [...DEFAULT_QUALITIES]
    return list.map((q) => {
      const meta = qs && qs[q]
      const sizeStr = meta && typeof meta === 'object' && typeof meta.sizeStr === 'string' ? meta.sizeStr : ''
      return { quality: q, sizeStr }
    })
  }

  const getBatchQualities = (infos) => {
    const tally = {}
    for (const it of infos) {
      const qs = it && it.meta && it.meta.qualitys
      if (!qs || typeof qs !== 'object') continue
      for (const q of Object.keys(qs)) tally[q] = (tally[q] || 0) + 1
    }
    const keys = Object.keys(tally)
    const ordered = QUALITY_DESC.filter((q) => keys.includes(q))
    const extra = keys.filter((q) => !ordered.includes(q))
    const list = ordered.length ? [...ordered, ...extra] : [...DEFAULT_QUALITIES]
    return list.map((q) => {
      const est = fmtEstSize(estimateBatchSizeMB(infos, q))
      const count = keys.length ? fmt(TXT.batchCount, { n: tally[q] || 0, total: infos.length }) : ''
      return {
        quality: q,
        sizeStr: [count, est].filter(Boolean).join(' · '),
      }
    })
  }

  // ================= 音质选择窗口 =================

  let activeDialog = null

  const closeDialog = () => {
    if (!activeDialog) return
    if (activeDialog.blockClose && activeDialog.blockClose()) return
    activeDialog.mask.remove()
    activeDialog = null
    document.removeEventListener('keydown', onKeydown, true)
  }

  let onKeydown = null

  const readDownloadDir = async () => {
    try {
      const cfg = await window.testData.getExtensionConfigValues(EXT_ID, ['downloadDir'])
      const value = cfg && typeof cfg.downloadDir === 'string' ? cfg.downloadDir.trim() : ''
      return value || DEFAULT_DIR_TEXT
    } catch {
      return DEFAULT_DIR_TEXT
    }
  }

  const openQualityDialog = (info) => {
    closeDialog()
    const qualities = getQualities(info)

    const mask = document.createElement('div')
    mask.className = 'alx-dl-mask'
    const panel = document.createElement('div')
    panel.className = 'alx-dl-panel'
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-modal', 'true')
    mask.appendChild(panel)

    const head = document.createElement('div')
    head.className = 'alx-dl-head'
    const titleEl = document.createElement('span')
    titleEl.textContent = TXT.dialogTitle
    const closeBtn = document.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = 'alx-dl-close'
    closeBtn.setAttribute('aria-label', 'Close')
    closeBtn.textContent = '×'
    head.append(titleEl, closeBtn)

    const song = document.createElement('div')
    song.className = 'alx-dl-song'
    const songName = document.createElement('div')
    songName.className = 'alx-dl-songname'
    songName.textContent = info.name
    const songMeta = document.createElement('div')
    songMeta.className = 'alx-dl-songmeta'
    const sourceTag = info.meta && info.meta.source ? info.meta.source : ''
    songMeta.textContent = [info.singer, sourceTag, info.meta && info.meta.albumName].filter(Boolean).join(' · ')
    song.append(songName, songMeta)

    const body = document.createElement('div')
    body.className = 'alx-dl-body'
    const label = document.createElement('div')
    label.className = 'alx-dl-label'
    label.textContent = TXT.chooseQuality
    body.appendChild(label)

    const statusEl = document.createElement('div')
    statusEl.className = 'alx-dl-status'
    const errEl = document.createElement('div')
    errEl.className = 'alx-dl-err'

    const qBtns = []
    let downloading = false

    const setBusy = (busy) => {
      downloading = busy
      for (const b of qBtns) b.disabled = busy
    }

    const startDownload = (quality) => {
      enqueueDownloads([info], quality, '')
      closeDialog()
      toast(TXT.queuedToast)
    }

    for (const q of qualities) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'alx-dl-quality'
      btn.dataset.quality = q.quality
      const nameEl = document.createElement('span')
      nameEl.textContent = qualityLabel(q.quality)
      btn.appendChild(nameEl)
      if (q.sizeStr) {
        const sizeEl = document.createElement('span')
        sizeEl.className = 'alx-dl-size'
        sizeEl.textContent = q.sizeStr
        btn.appendChild(sizeEl)
      }
      btn.addEventListener('click', () => {
        void startDownload(q.quality)
      })
      qBtns.push(btn)
      body.appendChild(btn)
    }
    body.append(statusEl, errEl)

    const foot = document.createElement('div')
    foot.className = 'alx-dl-foot'
    const dirEl = document.createElement('span')
    dirEl.className = 'alx-dl-dir'
    dirEl.textContent = TXT.saving + '…'
    const changeBtn = document.createElement('button')
    changeBtn.type = 'button'
    changeBtn.className = 'alx-dl-link'
    changeBtn.textContent = TXT.change
    foot.append(dirEl, changeBtn)

    panel.append(head, song, body, foot)

    const refreshDir = async () => {
      dirEl.textContent = TXT.saving + (await readDownloadDir())
    }
    void refreshDir()

    changeBtn.addEventListener('click', async () => {
      try {
        const res = await window.testData.showOpenDialog({
          title: TXT.changeTitle,
          properties: ['openDirectory', 'createDirectory'],
        })
        const picked = res && !res.canceled && res.filePaths && res.filePaths[0]
        if (!picked) return
        await window.testData.updateExtensionSettings(EXT_ID, { downloadDir: picked })
        toast(TXT.dirChanged + picked)
        await refreshDir()
      } catch (error) {
        toast(TXT.dirChangeFailed + String((error && error.message) || error), true)
      }
    })

    closeBtn.addEventListener('click', () => {
      closeDialog()
    })
    mask.addEventListener('mousedown', (e) => {
      if (e.target === mask) closeDialog()
    })
    mask.addEventListener('click', (e) => e.stopPropagation())
    mask.addEventListener('dblclick', (e) => e.stopPropagation())
    mask.addEventListener('contextmenu', (e) => e.stopPropagation())
    mask.addEventListener('keydown', (e) => e.stopPropagation())

    onKeydown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        closeDialog()
      }
    }
    document.addEventListener('keydown', onKeydown, true)

    document.body.appendChild(mask)
    activeDialog = { mask }
  }

  // ================= 批量下载 =================

  let batchMode = false
  const batchSelected = new Map()

  const DL_SVG =
    '<svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>'

  const rowKeyOf = (row) => {
    const info = readRowInfo(row)
    if (!info) return null
    return info.index + '|' + info.name + '|' + info.singer
  }

  const firstLine = (error) => String((error && error.message) || error || 'unknown error').split('\n')[0]

  const syncRowBatch = (row) => {
    let chk = row.querySelector(':scope > .alx-dl-check')
    if (!batchMode) {
      if (chk) chk.remove()
      row.classList.remove('alx-dl-row-selected')
      return
    }
    if (!chk) {
      chk = document.createElement('span')
      chk.className = 'alx-dl-check'
      chk.setAttribute('role', 'checkbox')
      chk.setAttribute('tabindex', '0')
      chk.title = TXT.selectSong
      chk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>'
      chk.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        toggleRowSelect(row)
      })
      chk.addEventListener('dblclick', (e) => e.stopPropagation())
      chk.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          e.stopPropagation()
          toggleRowSelect(row)
        }
      })
      row.insertBefore(chk, row.firstChild)
    }
    const key = rowKeyOf(row)
    const on = !!(key && batchSelected.has(key))
    chk.classList.toggle('alx-dl-checked', on)
    chk.setAttribute('aria-checked', on ? 'true' : 'false')
    row.classList.toggle('alx-dl-row-selected', on)
  }

  const toggleRowSelect = (row) => {
    const key = rowKeyOf(row)
    if (!key) return
    if (batchSelected.has(key)) {
      batchSelected.delete(key)
    } else {
      const info = findMusicInfo(row)
      if (info) batchSelected.set(key, info)
    }
    refreshBatchUI()
  }

  const BATCH_BTN_CLASS = 'alx-dl-batchbtn'
  let batchBarEl = null
  let batchBarInfo = null
  let batchBarSelect = null
  let batchBarStart = null
  let batchBarExit = null

  const ensureBatchBar = () => {
    if (batchBarEl) return batchBarEl
    const bar = document.createElement('div')
    bar.className = 'alx-dl-batchbar'
    bar.style.display = 'none'
    const info = document.createElement('span')
    info.className = 'alx-dl-batchbar-info'
    const mk = (text, cls, onClick) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'alx-dl-bbtn ' + cls
      b.textContent = text
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        onClick()
      })
      return b
    }
    const sel = mk(TXT.selectAll, '', () => toggleSelectAll())
    const start = mk(TXT.startDownload, 'alx-dl-bbtn-primary', () => startBatchDownload())
    const exit = mk(TXT.exitBatch, '', () => exitBatchMode())
    bar.append(info, sel, start, exit)
    document.body.appendChild(bar)
    batchBarEl = bar
    batchBarInfo = info
    batchBarSelect = sel
    batchBarStart = start
    batchBarExit = exit
    return bar
  }

  // 从已捕获的列表里找出当前页面正在显示的完整列表（用于全选）
  const findCurrentList = (rows) => {
    const infos = []
    for (const row of rows) {
      const info = readRowInfo(row)
      if (info && info.index >= 0) infos.push(info)
    }
    if (!infos.length) return null
    let best = null
    for (const entry of capturedLists) {
      const arr = entry.list
      if (!Array.isArray(arr) || !arr.length) continue
      let all = true
      for (const info of infos) {
        const it = arr[info.index]
        if (!it || it.name !== info.name || it.singer !== info.singer) {
          all = false
          break
        }
      }
      if (all && (!best || arr.length > best.length)) best = arr
    }
    return best
  }

  const toggleSelectAll = () => {
    const rows = Array.from(document.querySelectorAll('.my-list li > .container'))
    if (!rows.length) return
    const arr = findCurrentList(rows)
    if (arr) {
      const keys = arr.map((it, i) => (it ? `${i}|${it.name}|${it.singer}` : null))
      const allSelected = keys.every((k) => !k || batchSelected.has(k))
      if (allSelected) {
        for (const k of keys) if (k) batchSelected.delete(k)
      } else {
        arr.forEach((it, i) => {
          if (it) batchSelected.set(`${i}|${it.name}|${it.singer}`, it)
        })
      }
    } else {
      const items = rows.map((row) => ({ row, key: rowKeyOf(row) })).filter((x) => x.key)
      const allSelected = items.length > 0 && items.every((x) => batchSelected.has(x.key))
      if (allSelected) {
        for (const x of items) batchSelected.delete(x.key)
      } else {
        for (const x of items) {
          const info = findMusicInfo(x.row)
          if (info) batchSelected.set(x.key, info)
        }
        toast(fmt(TXT.visibleOnly, { n: items.length }))
      }
    }
    refreshBatchUI()
  }

  const exitBatchMode = () => {
    batchMode = false
    batchSelected.clear()
    refreshBatchUI()
  }

  const toggleBatchMode = () => {
    batchMode = !batchMode
    if (!batchMode) batchSelected.clear()
    refreshBatchUI()
  }

  const injectBatchButtons = () => {
    const headers = document.querySelectorAll('.header')
    for (const header of headers) {
      let multiBtn = null
      for (const u of header.querySelectorAll('button use')) {
        const href = u.getAttribute('xlink:href') || u.getAttribute('href') || ''
        if (href.endsWith('#icon-multiple')) {
          multiBtn = u.closest('button')
          break
        }
      }
      if (!multiBtn || !multiBtn.parentNode) continue
      let btn = multiBtn.parentNode.querySelector(':scope > .' + BATCH_BTN_CLASS)
      if (!btn) {
        btn = document.createElement('button')
        btn.type = 'button'
        btn.className = BATCH_BTN_CLASS
        btn.dataset.size = multiBtn.closest('.control-btns') ? 'normal' : 'mini'
        btn.innerHTML = DL_SVG + '<span></span>'
        btn.addEventListener('click', (e) => {
          e.stopPropagation()
          toggleBatchMode()
        })
        multiBtn.insertAdjacentElement('afterend', btn)
      }
      const label = btn.querySelector('span')
      if (label) {
        const txt = batchMode ? TXT.batchExit : TXT.batchBtn
        if (label.textContent !== txt) label.textContent = txt
      }
      btn.classList.toggle('alx-dl-on', batchMode)
      btn.title = batchMode ? TXT.batchExit : TXT.batchBtn

      // 歌单页：在「播放全部」按钮组后面加「下载歌单」
      const groups = header.querySelectorAll('.btns')
      const targetGroup = groups.length ? groups[0] : null
      let plBtn = targetGroup ? targetGroup.querySelector(':scope > .alx-dl-playlistbtn') : null
      if (targetGroup && !plBtn) {
        plBtn = document.createElement('button')
        plBtn.type = 'button'
        plBtn.className = 'alx-dl-batchbtn alx-dl-playlistbtn'
        plBtn.dataset.size = multiBtn.closest('.control-btns') ? 'normal' : 'mini'
        plBtn.innerHTML = DL_SVG + '<span></span>'
        plBtn.querySelector('span').textContent = TXT.playlistBtn
        plBtn.addEventListener('click', (e) => {
          e.stopPropagation()
          e.preventDefault()
          void startPlaylistDownload()
        })
        targetGroup.appendChild(plBtn)
      }
      if (plBtn) {
        const show = !!getPlaylistName()
        const nextDisplay = show ? '' : 'none'
        if (plBtn.style.display !== nextDisplay) plBtn.style.display = nextDisplay
        plBtn.title = TXT.playlistBtn
      }
    }
  }

  const updateBatchBar = () => {
    const bar = ensureBatchBar()
    const setBarDisplay = (value) => {
      if (bar.style.display !== value) bar.style.display = value
    }
    const setText = (el, value) => {
      if (el.textContent !== value) el.textContent = value
    }
    const rows = Array.from(document.querySelectorAll('.my-list li > .container'))
    if (!batchMode || !rows.length) {
      setBarDisplay('none')
      return
    }
    setBarDisplay('flex')
    setText(batchBarInfo, fmt(TXT.batchBar, { n: batchSelected.size }))
    const arr = findCurrentList(rows)
    let allSelected = false
    if (arr) {
      allSelected = arr.every((it, i) => !it || batchSelected.has(`${i}|${it.name}|${it.singer}`))
    } else {
      const keys = rows.map(rowKeyOf).filter(Boolean)
      allSelected = keys.length > 0 && keys.every((k) => batchSelected.has(k))
    }
    setText(batchBarSelect, allSelected ? TXT.unselectAll : TXT.selectAll)
    if (batchBarSelect.disabled) batchBarSelect.disabled = false
    if (batchBarStart.disabled !== (batchSelected.size === 0)) batchBarStart.disabled = batchSelected.size === 0
    if (batchBarExit.disabled) batchBarExit.disabled = false
  }

  const refreshBatchUI = () => {
    for (const row of document.querySelectorAll('.my-list li > .container')) syncRowBatch(row)
    injectBatchButtons()
    updateBatchBar()
  }

const pickFolder = async (defaultPath, title) => {
    const opts = {
      title: title || TXT.batchPickTitle,
      properties: ['openDirectory', 'createDirectory'],
    }
    if (defaultPath && /^(?:[a-zA-Z]:[\\/]|\/)/.test(defaultPath)) opts.defaultPath = defaultPath
    const res = await window.testData.showOpenDialog(opts)
    return res && !res.canceled && res.filePaths && res.filePaths[0] ? res.filePaths[0] : ''
  }

  // ================= 歌单上下文 =================

  const sanitizeFolderName = (name) => {
    const s = String(name || '')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/, '')
    return s || 'playlist'
  }

  const dirnameOf = (dir) => {
    const trimmed = String(dir || '').replace(/[\\/]+$/, '')
    const idx = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'))
    return idx > 0 ? trimmed.slice(0, idx) : trimmed
  }

  const joinPath = (base, name) => {
    const sep = base.includes('\\') || !base.includes('/') ? '\\' : '/'
    return String(base).replace(/[\\/]+$/, '') + sep + sanitizeFolderName(name)
  }

  const getRoutePath = () => (window.location.hash || '').replace(/^#/, '').split('?')[0]

  const getPlaylistName = () => {
    const route = getRoutePath()
    if (route !== '/online/songlist' && route !== '/library') return ''
    const titleEl = document.querySelector('.header .title')
    const name = titleEl ? (titleEl.textContent || '').trim() : ''
    return name
  }

  const getPlaylistInfos = () => {
    const rows = Array.from(document.querySelectorAll('.my-list li > .container'))
    let arr = rows.length ? findCurrentList(rows) : null
    if (!arr) {
      for (const entry of capturedLists) {
        if (Array.isArray(entry.list) && entry.list.length) {
          arr = entry.list
          break
        }
      }
    }
    if (!arr || !arr.length) return []
    return arr.filter((it) => it && typeof it.name === 'string')
  }

  // ================= 后台下载队列与下载列表 =================

  const PROGRESS_CMD = EXT_ID + ':downloadProgress'
  const TASK_STORE_KEY = 'alx-dl-tasks-v1'
  const MAX_TASKS = 300
  const queue = []
  let activeTaskId = ''
  let taskSeq = 0
  let tasks = []
  const taskInfos = new Map()

  const loadTasks = () => {
    try {
      const raw = window.localStorage.getItem(TASK_STORE_KEY)
      if (!raw) return []
      const arr = JSON.parse(raw)
      if (!Array.isArray(arr)) return []
      return arr
        .map((t) => {
          if (!t || typeof t !== 'object') return null
          const active = t.status === 'queued' || t.status === 'downloading'
          const status = t.status === 'done' || t.status === 'failed' ? t.status : active ? 'failed' : 'failed'
          return {
            id: String(t.id || ''),
            name: String(t.name || ''),
            singer: String(t.singer || ''),
            qualityReq: String(t.qualityReq || ''),
            quality: String(t.quality || ''),
            status,
            progress: typeof t.progress === 'number' ? t.progress : status === 'done' ? 100 : 0,
            received: Number(t.received) || 0,
            total: Number(t.total) || 0,
            dir: String(t.dir || ''),
            path: String(t.path || ''),
            fileName: String(t.fileName || ''),
            size: Number(t.size) || 0,
            error: t.error ? String(t.error) : active ? TXT.stInterrupted : '',
            ts: Number(t.ts) || Date.now(),
            finishedTs: Number(t.finishedTs) || 0,
          }
        })
        .filter((t) => t && t.id)
    } catch {
      return []
    }
  }

  const saveTasks = () => {
    try {
      const list = tasks.slice(0, MAX_TASKS).map((t) => ({
        id: t.id,
        name: t.name,
        singer: t.singer,
        qualityReq: t.qualityReq,
        quality: t.quality,
        status: t.status,
        progress: t.progress,
        received: t.received,
        total: t.total,
        dir: t.dir,
        path: t.path,
        fileName: t.fileName,
        size: t.size,
        error: t.error,
        ts: t.ts,
        finishedTs: t.finishedTs,
      }))
      window.localStorage.setItem(TASK_STORE_KEY, JSON.stringify(list))
    } catch {}
  }

  const isActiveTask = (t) => t.status === 'queued' || t.status === 'downloading'
  const activeTaskCount = () => tasks.reduce((n, t) => n + (isActiveTask(t) ? 1 : 0), 0)

  const formatBytes = (bytes) => {
    const n = Number(bytes) || 0
    if (n <= 0) return ''
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + 'GB'
    if (n >= 1048576) return (n / 1048576).toFixed(1) + 'MB'
    return Math.max(1, Math.round(n / 1024)) + 'KB'
  }

  let navItemEl = null
  let navBadgeEl = null
  let downloadsViewEl = null
  let downloadsListEl = null
  let downloadsSummaryEl = null
  let downloadsOpen = false
  const downloadsRowRefs = new Map()

  const updateNavBadge = () => {
    if (!navBadgeEl) return
    const n = activeTaskCount()
    if (n > 0) {
      navBadgeEl.textContent = String(n)
      if (navBadgeEl.style.display === 'none') navBadgeEl.style.display = ''
    } else if (navBadgeEl.style.display !== 'none') {
      navBadgeEl.style.display = 'none'
    }
  }

  const ensureNavItem = () => {
    const nav = document.querySelector('.aside-nav')
    if (!nav) return null
    if (navItemEl && document.body.contains(navItemEl) && navItemEl.parentNode === nav) {
      updateNavBadge()
      return navItemEl
    }
    const sampleA = [...nav.querySelectorAll('a.link')].find((el) => !el.closest('.alx-dl-navitem'))
    const sampleLi = sampleA ? sampleA.closest('li') : null
    const li = sampleLi ? sampleLi.cloneNode(true) : document.createElement('li')
    li.classList.add('alx-dl-navitem')
    let a = li.querySelector('a.link')
    if (!a) {
      a = document.createElement('a')
      a.className = sampleA ? sampleA.className.replace(/\bactive\b/g, '').trim() : 'link'
      li.appendChild(a)
    }
    a.classList.remove('active')
    a.setAttribute('aria-selected', 'false')
    a.setAttribute('aria-label', TXT.downloadsNav)
    a.setAttribute('href', '#/alx-downloads')
    const clsOf = (sel, fallback) => {
      const el = sampleA ? sampleA.querySelector(sel) : null
      return el && el.className ? el.className : fallback
    }
    a.innerHTML =
      '<div class="' + clsOf('.left', 'left') + '"><div class="' + clsOf('.icon', 'icon') + ' alx-dl-navicon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg></div><span class="' + clsOf('.nav-name', 'nav-name') + '"></span></div><div class="' + clsOf('.right', 'right') + '"><span class="alx-dl-navbadge" style="display:none"></span></div>'
    a.querySelector('.nav-name').textContent = TXT.downloadsNav
    a.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      openDownloadsView()
    })
    nav.appendChild(li)
    navItemEl = li
    navBadgeEl = a.querySelector('.alx-dl-navbadge')
    updateNavBadge()
    return li
  }

  const statusTextOf = (t) => {
    if (t.status === 'queued') return TXT.stQueued
    if (t.status === 'downloading') {
      const p = Math.round(t.progress)
      return p > 0 ? TXT.stDownloading + ' ' + Math.min(99, p) + '%' : TXT.stDownloading + '…'
    }
    if (t.status === 'done') return '✓ ' + TXT.stDone
    return '✗ ' + TXT.stFailed
  }

  const taskMetaText = (t) => {
    const q = t.quality || t.qualityReq
    const parts = []
    if (q) parts.push(qualityLabel(q))
    if (t.status === 'failed' && t.error) parts.push(t.error)
    else if (t.status === 'done' && t.path) parts.push(t.path)
    else if (t.dir) parts.push(t.dir)
    return parts.join(' · ')
  }

  const applyTaskRowState = (t, refs) => {
    if (!refs) return
    const statusText = statusTextOf(t)
    if (refs.statusEl.textContent !== statusText) refs.statusEl.textContent = statusText
    refs.rowEl.dataset.status = t.status
    refs.rowEl.classList.toggle('alx-dl-vrow-fail', t.status === 'failed')
    refs.rowEl.classList.toggle('alx-dl-vrow-done', t.status === 'done')
    let pct = 0
    let indeterminate = false
    if (t.status === 'done') pct = 100
    else if (t.status === 'downloading' && t.progress < 0) indeterminate = true
    else if (t.status === 'downloading') pct = Math.max(2, Math.min(99, t.progress))
    else if (t.status === 'failed') pct = Math.max(0, Math.min(99, t.progress))
    refs.barEl.classList.toggle('alx-dl-vbar-indeterminate', indeterminate)
    if (!indeterminate) refs.barEl.style.width = pct + '%'
    else refs.barEl.style.width = '100%'
    const metaText = taskMetaText(t)
    if (refs.metaEl && refs.metaEl.textContent !== metaText) refs.metaEl.textContent = metaText
    if (t.status === 'done' && t.path && !refs.donePath) refs.donePath = t.path
  }

  const updateTaskRow = (t) => {
    if (!downloadsOpen) return
    applyTaskRowState(t, downloadsRowRefs.get(t.id))
  }

  const buildTaskRow = (t) => {
    const row = document.createElement('div')
    row.className = 'alx-dl-vrow'
    row.dataset.id = t.id
    const main = document.createElement('div')
    main.className = 'alx-dl-vmain'
    const nameEl = document.createElement('div')
    nameEl.className = 'alx-dl-vname'
    nameEl.textContent = t.name + (t.singer ? ' - ' + t.singer : '')
    const metaEl = document.createElement('div')
    metaEl.className = 'alx-dl-vmeta'
    main.append(nameEl, metaEl)

    const right = document.createElement('div')
    right.className = 'alx-dl-vright'
    const statusEl = document.createElement('div')
    statusEl.className = 'alx-dl-vstatus'
    const barWrap = document.createElement('div')
    barWrap.className = 'alx-dl-vprogress'
    const barEl = document.createElement('div')
    barEl.className = 'alx-dl-vbar'
    barWrap.appendChild(barEl)
    right.append(statusEl, barWrap)

    row.append(main, right)
    const refs = { rowEl: row, statusEl, barEl, metaEl, donePath: '' }
    applyTaskRowState(t, refs)
    return { row, refs }
  }

  const renderTasksView = () => {
    if (!downloadsListEl) return
    downloadsRowRefs.clear()
    downloadsListEl.innerHTML = ''
    const active = activeTaskCount()
    if (downloadsSummaryEl) downloadsSummaryEl.textContent = fmt(TXT.dlCountSummary, { n: tasks.length, active })
    if (!tasks.length) {
      const empty = document.createElement('div')
      empty.className = 'alx-dl-vempty'
      empty.textContent = TXT.dlEmpty
      downloadsListEl.appendChild(empty)
      return
    }
    for (const t of tasks) {
      const { row, refs } = buildTaskRow(t)
      downloadsListEl.appendChild(row)
      downloadsRowRefs.set(t.id, refs)
    }
  }

  const buildDownloadsView = () => {
    const view = document.createElement('div')
    view.className = 'alx-dl-view'
    view.style.display = 'none'

    const head = document.createElement('div')
    head.className = 'alx-dl-vhead'
    const title = document.createElement('div')
    title.className = 'alx-dl-vtitle'
    title.textContent = TXT.downloadsTitle
    const summary = document.createElement('div')
    summary.className = 'alx-dl-vsummary'
    const actions = document.createElement('div')
    actions.className = 'alx-dl-vactions'
    const mkBtn = (text, onClick) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'alx-dl-bbtn'
      b.textContent = text
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        onClick()
      })
      return b
    }
    const clearDoneBtn = mkBtn(TXT.clearDone, () => {
      tasks = tasks.filter((t) => isActiveTask(t) || t.status !== 'done')
      saveTasks()
      updateNavBadge()
      renderTasksView()
    })
    const clearAllBtn = mkBtn(TXT.clearAll, () => {
      tasks = tasks.filter((t) => isActiveTask(t))
      saveTasks()
      updateNavBadge()
      renderTasksView()
    })
    actions.append(clearDoneBtn, clearAllBtn)
    head.append(title, summary, actions)

    const list = document.createElement('div')
    list.className = 'alx-dl-vlist'

    view.append(head, list)
    downloadsViewEl = view
    downloadsListEl = list
    downloadsSummaryEl = summary
  }

  const openDownloadsView = () => {
    const host = document.getElementById('app-right')
    if (!host) return
    if (!downloadsViewEl) buildDownloadsView()
    host.appendChild(downloadsViewEl)
    downloadsViewEl.style.display = 'flex'
    downloadsOpen = true
    for (const a of document.querySelectorAll('.aside-nav a.link.active')) a.classList.remove('active')
    const own = navItemEl ? navItemEl.querySelector('a.link') : null
    if (own) own.classList.add('active')
    renderTasksView()
  }

  const closeDownloadsView = () => {
    if (!downloadsOpen) return
    downloadsOpen = false
    if (downloadsViewEl) downloadsViewEl.style.display = 'none'
    const own = navItemEl ? navItemEl.querySelector('a.link') : null
    if (own) own.classList.remove('active')
  }

  const pumpQueue = async () => {
    if (activeTaskId) return
    while (queue.length) {
      const id = queue.shift()
      const task = tasks.find((t) => t.id === id)
      if (!task || task.status !== 'queued') continue
      activeTaskId = id
      task.status = 'downloading'
      task.progress = 0
      updateNavBadge()
      renderTasksView()
      const info = taskInfos.get(id)
      const poll = window.setInterval(async () => {
        try {
          const raw = await window.testData.executeCommand(PROGRESS_CMD, [id])
          const p = Array.isArray(raw) ? raw[0] : raw
          if (!p || !isActiveTask(task)) return
          if (typeof p.received === 'number') task.received = p.received
          if (typeof p.total === 'number' && p.total > 0) task.total = p.total
          if (p.phase === 'saving') task.progress = 97
          else if (p.phase === 'resolving') task.progress = Math.max(task.progress, 3)
          else if (p.phase === 'downloading') {
            if (typeof p.progress === 'number' && p.progress >= 0) task.progress = Math.max(task.progress, Math.min(97, p.progress))
            else task.progress = -1
          }
          updateTaskRow(task)
        } catch {}
      }, 400)
      try {
        const res = await window.testData.executeCommand(COMMAND, [info, task.qualityReq, task.dir, id])
        task.status = 'done'
        task.progress = 100
        task.quality = res && res.quality ? res.quality : task.qualityReq
        task.path = (res && res.path) || ''
        task.fileName = (res && res.fileName) || ''
        task.size = (res && res.size) || task.total || 0
        task.total = task.size
        task.error = ''
      } catch (error) {
        task.status = 'failed'
        if (task.progress < 0) task.progress = 0
        const raw = String((error && error.message) || error || 'unknown error')
        task.error = /not found/i.test(raw) ? TXT.extMissing : firstLine(raw)
      }
      window.clearInterval(poll)
      task.finishedTs = Date.now()
      activeTaskId = ''
      taskInfos.delete(id)
      saveTasks()
      updateNavBadge()
      renderTasksView()
    }
  }

  const enqueueDownloads = (infos, quality, dir) => {
    const list = (infos || []).filter((it) => it && typeof it.name === 'string')
    if (!list.length) return 0
    const now = Date.now()
    const fresh = []
    for (const info of list) {
      const id = 'alx' + now.toString(36) + '-' + (++taskSeq).toString(36) + '-' + Math.random().toString(36).slice(2, 6)
      fresh.push({
        id,
        name: info.name,
        singer: info.singer || '',
        qualityReq: quality,
        quality: '',
        status: 'queued',
        progress: 0,
        received: 0,
        total: 0,
        dir: dir || '',
        path: '',
        fileName: '',
        size: 0,
        error: '',
        ts: now,
        finishedTs: 0,
      })
      taskInfos.set(id, info)
      queue.push(id)
    }
    tasks = [...fresh, ...tasks].slice(0, MAX_TASKS)
    saveTasks()
    updateNavBadge()
    renderTasksView()
    void pumpQueue()
    return fresh.length
  }

  // ================= 批量 / 歌单下载 =================

  const startBatchDownload = async () => {
    const infos = Array.from(batchSelected.values())
    if (!infos.length) {
      toast(TXT.batchEmpty, true)
      return
    }
    let defaultDir = ''
    try {
      defaultDir = await readDownloadDir()
    } catch {
      defaultDir = ''
    }
    const playlistName = getPlaylistName()
    let picked = ''
    try {
      picked = await pickFolder(defaultDir, TXT.batchPickTitle)
    } catch (error) {
      toast(TXT.dirChangeFailed + String((error && error.message) || error), true)
      return
    }
    if (!picked) return
    const targetDir = playlistName ? joinPath(picked, playlistName) : picked
    openBatchDialog(infos, targetDir, { playlistName })
  }

  const startPlaylistDownload = async () => {
    const playlistName = getPlaylistName()
    if (!playlistName) {
      toast(TXT.noInfo, true)
      return
    }
    const infos = getPlaylistInfos()
    if (!infos.length) {
      toast(TXT.playlistEmpty, true)
      return
    }
    let defaultDir = ''
    try {
      defaultDir = await readDownloadDir()
    } catch {
      defaultDir = ''
    }
    let picked = ''
    try {
      picked = await pickFolder(defaultDir, TXT.batchPickTitle)
    } catch (error) {
      toast(TXT.dirChangeFailed + String((error && error.message) || error), true)
      return
    }
    if (!picked) return
    if (batchMode) exitBatchMode()
    openBatchDialog(infos, joinPath(picked, playlistName), { playlistName })
  }

  const openBatchDialog = (infos, dir, meta) => {
    closeDialog()
    const total = infos.length
    const qualities = getBatchQualities(infos)
    const playlistName = (meta && meta.playlistName) || ''
    let batchDir = dir

    const mask = document.createElement('div')
    mask.className = 'alx-dl-mask'
    const panel = document.createElement('div')
    panel.className = 'alx-dl-panel alx-dl-panel-wide'
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-modal', 'true')
    mask.appendChild(panel)

    const head = document.createElement('div')
    head.className = 'alx-dl-head'
    const titleEl = document.createElement('span')
    titleEl.textContent = playlistName ? TXT.playlistDialogTitle : TXT.batchDialogTitle
    const closeBtn = document.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = 'alx-dl-close'
    closeBtn.setAttribute('aria-label', 'Close')
    closeBtn.textContent = '×'
    head.append(titleEl, closeBtn)

    const song = document.createElement('div')
    song.className = 'alx-dl-song'
    const songName = document.createElement('div')
    songName.className = 'alx-dl-songname'
    songName.textContent = playlistName ? fmt(TXT.playlistChosen, { name: playlistName, n: total }) : fmt(TXT.batchChosen, { n: total })
    const songMeta = document.createElement('div')
    songMeta.className = 'alx-dl-songmeta'
    songMeta.textContent =
      infos
        .slice(0, 4)
        .map((it) => it.name)
        .join('、') + (total > 4 ? ' 等' : '')
    song.append(songName, songMeta)

    const body = document.createElement('div')
    body.className = 'alx-dl-body'
    const label = document.createElement('div')
    label.className = 'alx-dl-label'
    label.textContent = TXT.batchQualityHint

    const chooseQuality = (quality) => {
      enqueueDownloads(infos, quality, batchDir)
      closeDialog()
      if (batchMode) exitBatchMode()
      toast(fmt(TXT.batchQueued, { n: total }))
    }

    const qBtns = []
    for (const q of qualities) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'alx-dl-quality'
      btn.dataset.quality = q.quality
      const nameEl = document.createElement('span')
      nameEl.textContent = qualityLabel(q.quality)
      btn.appendChild(nameEl)
      if (q.sizeStr) {
        const sizeEl = document.createElement('span')
        sizeEl.className = 'alx-dl-size'
        sizeEl.textContent = q.sizeStr
        btn.appendChild(sizeEl)
      }
      btn.addEventListener('click', () => {
        chooseQuality(q.quality)
      })
      qBtns.push(btn)
    }
    body.append(label, ...qBtns)
    if (playlistName) {
      const folderHint = document.createElement('div')
      folderHint.className = 'alx-dl-label alx-dl-folderhint'
      folderHint.textContent = fmt(TXT.playlistFolderLabel, { name: sanitizeFolderName(playlistName) })
      body.appendChild(folderHint)
    }

    const foot = document.createElement('div')
    foot.className = 'alx-dl-foot'
    const dirEl = document.createElement('span')
    dirEl.className = 'alx-dl-dir'
    const changeBtn = document.createElement('button')
    changeBtn.type = 'button'
    changeBtn.className = 'alx-dl-link'
    changeBtn.textContent = TXT.change
    foot.append(dirEl, changeBtn)

    panel.append(head, song, body, foot)

    const refreshDir = () => {
      dirEl.textContent = TXT.saving + batchDir
      dirEl.title = batchDir
    }
    refreshDir()

    changeBtn.addEventListener('click', async () => {
      try {
        const picked = await pickFolder(playlistName ? dirnameOf(batchDir) : batchDir)
        if (!picked) return
        batchDir = playlistName ? joinPath(picked, playlistName) : picked
        refreshDir()
      } catch (error) {
        toast(TXT.dirChangeFailed + String((error && error.message) || error), true)
      }
    })

    closeBtn.addEventListener('click', () => {
      closeDialog()
    })
    mask.addEventListener('mousedown', (e) => {
      if (e.target === mask) closeDialog()
    })
    mask.addEventListener('click', (e) => e.stopPropagation())
    mask.addEventListener('dblclick', (e) => e.stopPropagation())
    mask.addEventListener('contextmenu', (e) => e.stopPropagation())
    mask.addEventListener('keydown', (e) => e.stopPropagation())

    onKeydown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        closeDialog()
      }
    }
    document.addEventListener('keydown', onKeydown, true)

    document.body.appendChild(mask)
    activeDialog = { mask }
  }

  // ================= 列表按钮注入 =================

  const BTN_CLASS = 'alx-dl-btn'

  const createDownloadBtn = (row) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = BTN_CLASS
    btn.title = TXT.download
    btn.setAttribute('aria-label', TXT.download)
    btn.innerHTML =
      '<svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>'
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      e.preventDefault()
      const info = findMusicInfo(row)
      if (!info) {
        toast(TXT.noInfo, true)
        return
      }
      openQualityDialog(info)
    })
    btn.addEventListener('dblclick', (e) => e.stopPropagation())
    btn.addEventListener('keydown', (e) => e.stopPropagation())
    return btn
  }

  const scanRows = () => {
    const rows = document.querySelectorAll('.my-list li > .container')
    for (const row of rows) {
      const right = row.querySelector(':scope > .name-cell > .name-right')
      if (right && !right.querySelector(':scope > .' + BTN_CLASS)) {
        const btn = createDownloadBtn(row)
        const heart = right.querySelector(':scope > .music-heart-btn')
        if (heart) heart.insertAdjacentElement('afterend', btn)
        else right.appendChild(btn)
      }
      syncRowBatch(row)
    }
    injectBatchButtons()
    updateBatchBar()
    ensureNavItem()
  }

  let scanTimer = 0
  const scheduleScan = () => {
    if (scanTimer) return
    scanTimer = window.setTimeout(() => {
      scanTimer = 0
      try {
        scanRows()
      } catch (err) {
        console.warn('[alx-dl] scan failed', err)
      }
    }, 60)
  }

  const boot = () => {
    hookIpc()
    tasks = loadTasks()
    saveTasks()
    ensureNavItem()
    scanRows()
    window.addEventListener('hashchange', () => {
      closeDownloadsView()
      if (batchMode || batchSelected.size) exitBatchMode()
      scheduleScan()
    })
    document.addEventListener(
      'click',
      (e) => {
        if (!downloadsOpen) return
        const target = e.target
        if (!(target instanceof Element)) return
        if (target.closest('.alx-dl-view') || target.closest('.alx-dl-navitem')) return
        if (target.closest('.aside')) {
          closeDownloadsView()
          return
        }
        if (target.closest('a') || target.closest('.link')) closeDownloadsView()
      },
      true
    )
    const observer = new MutationObserver(() => {
      hookIpc()
      scheduleScan()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    window.setInterval(() => {
      if (!hookIpc()) return
    }, 1000)
  }

  if (document.body) boot()
  else document.addEventListener('DOMContentLoaded', boot, { once: true })
})()