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
  const DEFAULT_QUALITIES = ['flac', '320k', '128k']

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
    return list.map((q) => ({
      quality: q,
      sizeStr: keys.length ? fmt(TXT.batchCount, { n: tally[q] || 0, total: infos.length }) : '',
    }))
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

    const startDownload = async (quality) => {
      if (downloading) return
      setBusy(true)
      errEl.textContent = ''
      statusEl.textContent = fmt(TXT.downloading, { q: qualityLabel(quality) })
      try {
        const res = await window.testData.executeCommand(COMMAND, [info, quality])
        closeDialog()
        const actualQuality = res && res.quality ? res.quality : quality
        const file = (res && (res.fileName || res.path)) || info.name
        const path = (res && res.path) || ''
        const template = actualQuality !== quality ? TXT.doneDegraded : TXT.done
        toast(fmt(template, { file, path, q: qualityLabel(actualQuality) }))
      } catch (error) {
        setBusy(false)
        statusEl.textContent = ''
        const raw = String((error && error.message) || error || 'unknown error')
        const firstLine = raw.split('\n')[0]
        errEl.textContent = /not found/i.test(raw) ? TXT.extMissing : firstLine
      }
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

  const pickFolder = async (defaultPath) => {
    const opts = {
      title: TXT.batchPickTitle,
      properties: ['openDirectory', 'createDirectory'],
    }
    if (defaultPath && /^(?:[a-zA-Z]:[\\/]|\/)/.test(defaultPath)) opts.defaultPath = defaultPath
    const res = await window.testData.showOpenDialog(opts)
    return res && !res.canceled && res.filePaths && res.filePaths[0] ? res.filePaths[0] : ''
  }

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
    let picked = ''
    try {
      picked = await pickFolder(defaultDir)
    } catch (error) {
      toast(TXT.dirChangeFailed + String((error && error.message) || error), true)
      return
    }
    if (!picked) return
    openBatchDialog(infos, picked)
  }

  const openBatchDialog = (infos, dir) => {
    closeDialog()
    const total = infos.length
    const qualities = getBatchQualities(infos)
    let batchDir = dir
    let running = false
    let cancelRequested = false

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
    titleEl.textContent = TXT.batchDialogTitle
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
    songName.textContent = fmt(TXT.batchChosen, { n: total })
    const songMeta = document.createElement('div')
    songMeta.className = 'alx-dl-songmeta'
    songMeta.textContent = infos
      .slice(0, 4)
      .map((it) => it.name)
      .join('、') + (total > 4 ? ' 等' : '')
    song.append(songName, songMeta)

    const body = document.createElement('div')
    body.className = 'alx-dl-body'
    const label = document.createElement('div')
    label.className = 'alx-dl-label'
    label.textContent = TXT.batchQualityHint

    const progressWrap = document.createElement('div')
    progressWrap.className = 'alx-dl-progress'
    progressWrap.style.display = 'none'
    const progressBar = document.createElement('div')
    progressBar.className = 'alx-dl-progress-bar'
    progressWrap.appendChild(progressBar)

    const statusEl = document.createElement('div')
    statusEl.className = 'alx-dl-status'
    const plistEl = document.createElement('div')
    plistEl.className = 'alx-dl-plist'
    const errEl = document.createElement('div')
    errEl.className = 'alx-dl-err'

    const qBtns = []
    const setBusy = (busy) => {
      running = busy
      closeBtn.disabled = busy
      changeBtn.disabled = busy
      stopBtn.disabled = busy && cancelRequested
    }

    const addLog = (it, ok, extra) => {
      const line = document.createElement('div')
      line.className = 'alx-dl-pline ' + (ok ? 'alx-dl-ok' : 'alx-dl-fail')
      line.textContent = (ok ? '✓ ' : '✗ ') + it.name + (it.singer ? ' - ' + it.singer : '') + (extra ? '：' + extra : '')
      plistEl.appendChild(line)
      plistEl.scrollTop = plistEl.scrollHeight
    }

    const runBatch = async (quality) => {
      if (running) return
      cancelRequested = false
      setBusy(true)
      label.style.display = 'none'
      for (const b of qBtns) b.style.display = 'none'
      progressWrap.style.display = 'block'
      stopBtn.style.display = 'inline'
      statusEl.textContent = fmt(TXT.batchProgress, { i: 1, n: total, name: infos[0].name })
      let ok = 0
      let fail = 0
      let stopped = false
      for (let i = 0; i < total; i++) {
        if (cancelRequested) {
          stopped = true
          break
        }
        const it = infos[i]
        statusEl.textContent = fmt(TXT.batchProgress, { i: i + 1, n: total, name: it.name + (it.singer ? ' - ' + it.singer : '') })
        progressBar.style.width = Math.round((i / total) * 100) + '%'
        try {
          const res = await window.testData.executeCommand(COMMAND, [it, quality, batchDir])
          ok++
          const actualQuality = res && res.quality ? res.quality : quality
          addLog(it, true, actualQuality !== quality ? fmt(TXT.degraded, { q: qualityLabel(actualQuality) }) : '')
        } catch (error) {
          fail++
          addLog(it, false, /not found/i.test(String((error && error.message) || error)) ? TXT.extMissing : firstLine(error))
        }
        progressBar.style.width = Math.round(((i + 1) / total) * 100) + '%'
      }
      running = false
      closeBtn.disabled = false
      changeBtn.disabled = false
      stopBtn.style.display = 'none'
      if (stopped) {
        statusEl.textContent = fmt(TXT.batchStopped, { ok, fail, total })
      } else if (!fail) {
        statusEl.textContent = fmt(TXT.batchDoneAll, { ok, total })
      } else {
        statusEl.textContent = fmt(TXT.batchDone, { ok, fail })
      }
      exitBatchMode()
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
        void runBatch(q.quality)
      })
      qBtns.push(btn)
    }
    body.append(label, ...qBtns, progressWrap, statusEl, plistEl, errEl)

    const foot = document.createElement('div')
    foot.className = 'alx-dl-foot'
    const dirEl = document.createElement('span')
    dirEl.className = 'alx-dl-dir'
    dirEl.textContent = TXT.saving + '…'
    const changeBtn = document.createElement('button')
    changeBtn.type = 'button'
    changeBtn.className = 'alx-dl-link'
    changeBtn.textContent = TXT.change
    const stopBtn = document.createElement('button')
    stopBtn.type = 'button'
    stopBtn.className = 'alx-dl-link alx-dl-stop'
    stopBtn.textContent = TXT.stopDownload
    stopBtn.style.display = 'none'
    stopBtn.addEventListener('click', () => {
      if (!running) return
      cancelRequested = true
      stopBtn.disabled = true
      statusEl.textContent = TXT.stopping
    })
    foot.append(dirEl, changeBtn, stopBtn)

    panel.append(head, song, body, foot)

    const refreshDir = () => {
      const text = TXT.saving + batchDir
      if (dirEl.textContent !== text) dirEl.textContent = text
    }
    refreshDir()

    changeBtn.addEventListener('click', async () => {
      if (running) return
      try {
        const picked = await pickFolder(batchDir)
        if (!picked) return
        batchDir = picked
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
    activeDialog = { mask, blockClose: () => running }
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
    scanRows()
    window.addEventListener('hashchange', () => {
      if (batchMode || batchSelected.size) exitBatchMode()
    })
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