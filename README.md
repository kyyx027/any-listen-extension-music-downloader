# 音乐下载器（Any Listen 扩展）

给 [Any Listen](https://github.com/any-listen/any-listen) 加上下载歌曲的能力：歌曲列表单曲下载、批量勾选下载、默认下载目录、按最高音质自动降级。可随时安装、停用、卸载，不依赖洛雪音乐本体。

- 扩展 ID：`music-downloader`
- 版本：0.2.1
- 适配引擎：Any Listen 1.3.1+（0.11.x）
- 安装包：`build/music-downloader_v0.2.1.alix`（在 Releases 下载，或本地 `npm run build` 生成）

## 安装

1. 下载 `music-downloader_v*.alix`（Releases 里）或本地构建后的 `build/music-downloader_v0.2.1.alix`
2. Any Listen → 扩展页 → 右上角「从 ALIX 安装…」，选中该文件（已装旧版直接覆盖安装）
3. 安装后启用，首次使用需按「导入音源」一节导入至少一个支持网易云（wy）的 LX 音源脚本

歌曲列表里的下载按钮需要配合 `app-patch/` 里的界面补丁，见下一节。

## 歌曲列表下载按钮（需打界面补丁）

Any Listen 的扩展 API 不能往歌曲列表里加按钮，所以给 `resources/app.asar` 打了一小段补丁：

- 每首歌的爱心图标旁边加一个下载图标
- 点击后弹「下载歌曲」窗口，按这首歌可用的音质列出按钮（带文件大小）
- 选音质后直接下载到默认目录，不再弹另存为；完成后底部出提示
- 窗口底部「更改…」可直接选一个文件夹作为默认下载目录
- 列表顶部工具栏（播放全部/随机播放那一排）加「批量下载」按钮：进入勾选模式后每行左侧出现复选框，底部浮条显示「已选 N 首 / 全选 / 开始下载 / 退出」（全选针对整个列表，含未滚动到的歌曲）；点「开始下载」先弹文件夹选择框（默认定位到当前默认下载目录，本次选择的文件夹只用于这批任务，不改扩展设置）；确认后弹音质窗口，选「最高音质」（如无损 FLAC），某首歌没有该音质时自动降到下一等级（结果里标「已降级为 …」）；弹窗内显示进度条、逐首结果和失败原因，可中途「停止下载」，结束后自动退出勾选模式

### 打补丁 / 刷新 / 还原

先完全退出 Any Listen（托盘图标右键退出），再在工程目录执行：

```bash
node app-patch/apply-patch.mjs            # 打补丁；已打过的会从原始备份重新生成
node app-patch/apply-patch.mjs --check    # 看补丁状态、界面资源是否同步
node app-patch/apply-patch.mjs --revert   # 还原成原版 app.asar
# 自定义安装目录：--app="D:\你的路径\any-listen"
```

- 原版备份在 `resources/app.asar.alx-bak`；默认安装目录是 `D:\ruanjian\lxmusic\anylisten\any-listen`，装在其他位置请加 `--app="你的 any-listen 目录"`。脚本依赖 `@electron/asar`（已在 devDependencies，先 `npm install`）。
- 补丁做两件事：`dist/view-main/index.html` 注入 `alx-dl.js` / `alx-dl.css`；`dist/electron/extension-service.worker.js` 的 `writeSaveBoxFile` 允许直接写绝对路径（支持 `~` 和 `%USERPROFILE%` 这类环境变量）并自动建目录。
- **Any Listen 升级后会覆盖 `app.asar`，列表按钮会消失，重新运行一次 `apply-patch.mjs` 即可**（扩展本身和配置不受影响）。

## 设置

| 设置 | 说明 |
| --- | --- |
| 默认下载目录 | 列表下载按钮直接存到这里，默认 `%USERPROFILE%\Music\AnyListen`，支持绝对路径和环境变量；留空则每次弹另存为 |
| 下载音质 | 扩展设置页按钮用的音质，`flac24bit` / `flac` / `320k` / `128k`，默认 320k。脚本不支持时自动降级并在已启用脚本间轮换 |
| 文件名格式 | 默认 `{name} - {singer}`，可用 `{album}` |
| 启用脚本 | 勾选参与下载的音源 |

## 使用

- **歌曲列表**：点爱心旁的下载图标 → 选音质 → 直接存到默认目录（目录不存在会自动创建）。
- **列表批量下载**：列表顶部点「批量下载」→ 勾选歌曲（或点底部浮条「全选」）→「开始下载」→ 选保存文件夹 → 选最高音质，逐首下载到所选文件夹（不改默认目录），缺少所选音质的歌曲自动降级，显示进度与逐首结果。
- **扩展设置页按钮**：
  - **下载歌曲…**：弹输入框，支持歌名、`歌名 - 歌手`、网易云歌曲链接 / 纯数字 ID / 163cn.tv 短链、手机分享文案；关键词走网易云搜索，弹编号列表挑选。
  - **批量下载…**：多条用 `;` 分隔，选文件夹后顺序下载，结束汇总成功/失败明细。
- 命令面板可搜「下载歌曲」「批量下载」「导入本地音源」「导入在线音源」「查看音源状态」；列表按钮对应的 `downloadMusic` 是隐藏命令，不占命令面板。

## 首次配置：导入音源

下载直链来自 LX 音源脚本，扩展需要自己加载一份（不读取 lx-api-source-loader 的目录）。

- **导入本地音源…**：选 .js 音源脚本。已有 lx-api-source-loader 脚本的可以直接去
  `%APPDATA%\any-listen\AnyListenDatas\extension\datas\lx-api-source-loader\storage\scripts\`
  全选无扩展名文件导入。
- **导入在线音源…**：粘贴脚本的 http/https 直链，扩展下载后导入。
- **查看音源状态**：检查哪些脚本加载成功、支持哪些平台/音质。

至少启用一个支持网易云（wy）的音源才能下载。

## 行为说明

- 直链会先用 Range 请求校验可用性，失败自动换下一个音质/脚本。
- 文件先整体进内存再写盘，52 MB 的 flac 实测正常；单文件上限 160 MB。
- 列表按钮匹配不到歌曲 ID 时，会按「歌名 + 歌手」走网易云搜索补全。
- 曲目检索走网易云公开搜索接口（未登录），版权受限的歌曲（如周杰伦原唱）搜不到原版，只能换关键词或音源。
- 扩展设置页的「下载歌曲…」仍走系统另存为；批量下载保存目录令牌 30 分钟过期，特别大的批量任务中途可能需要重新选一次文件夹。

## 开发

```bash
npm install
npm run build                 # 产出 dist/ 和 build/music-downloader_v0.2.1.alix
node scripts/e2e-test.mjs     # Node 端全流程验证（真实加载本机 LX 音源、真下载、写文件）
```

- `config.ts` 扩展清单与设置/命令声明
- `src/main/` 主进程逻辑：`netease.ts` 搜索/详情，`lx/` 音源运行时，`downloader.ts` 下载流程
- `src/isolate-preload/` 音源隔离环境（复刻 lx-api-source-loader 的上下文，Apache-2.0）
- `i18n/` 中英文案
- `app-patch/` 界面补丁：`apply-patch.mjs`、`assets/alx-dl.js`、`assets/alx-dl.css`

## 限制

- 列表按钮依赖 `app.asar` 补丁，不用补丁时扩展只有设置页按钮和命令面板入口。
- 宿主把命令参数整体塞进第一个实参，`downloadMusic` 已兼容包装与展开两种形态。

## 致谢与声明

- 音源隔离环境复刻自官方 [any-listen-extension-lx-api-source-loader](https://github.com/any-listen)，遵循 Apache-2.0。
- 扩展基于 [@any-listen/extension-kit](https://github.com/any-listen/extension-kit) 构建。
- 下载直链由用户自行导入的 LX 音源脚本提供，本项目不存储、不分发任何音频文件；仅供学习交流，请勿用于商业用途。

## 许可

Apache-2.0