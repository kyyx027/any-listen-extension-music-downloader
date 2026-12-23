# 音乐下载器（Any Listen 扩展）

给 [Any Listen](https://github.com/any-listen/any-listen) 加上下载歌曲的能力：歌曲列表单曲下载、歌单整单下载、批量勾选下载、后台下载队列与左侧栏「下载列表」、默认下载目录、按最高音质自动降级。可随时安装、停用、卸载，不依赖洛雪音乐本体。

- 扩展 ID：`music-downloader`
- 版本：0.3.0
- 适配引擎：Any Listen 1.3.1+（0.11.x）
- 安装包：`build/music-downloader_v0.3.0.alix`（在 Releases 下载，或本地 `npm run build` 生成）

## 安装

1. 下载 `music-downloader_v*.alix`（Releases 里）或本地构建后的 `build/music-downloader_v0.2.1.alix`
2. Any Listen → 扩展页 → 右上角「从 ALIX 安装…」，选中该文件（已装旧版直接覆盖安装）
3. 安装后启用，首次使用需按「导入音源」一节导入至少一个支持网易云（wy）的 LX 音源脚本

歌曲列表里的下载按钮需要配合 `app-patch/` 里的界面补丁，见下一节。

## 歌曲列表下载按钮（需打界面补丁）

Any Listen 的扩展 API 不能往歌曲列表里加按钮，所以给 `resources/app.asar` 打了一小段补丁：

- 每首歌的爱心图标旁边加一个下载图标
- 下载改为后台队列，不再弹阻塞窗口，点完音质窗口立即关闭，可继续操作其他页面
- 左侧栏新增「下载列表」入口（带进行中数量角标）：记录每条歌曲的 排队中 / 正在下载 / 已完成 / 下载失败 状态与进度条，可清除已完成或清空列表；记录持久保存，重启后未完成任务标记为「已中断」
- 歌单页顶部（播放全部/随机播放旁边）新增「下载歌单」按钮，可整单加入下载队列
- 歌单页的「下载歌单」以及歌单内勾选「批量下载」时，选定文件夹后会自动追加歌单同名子文件夹（例如选 `D:\x` 下载歌单「深空当铺」，歌曲落在 `D:\x\深空当铺\`）；弹窗会提示将保存到的歌单文件夹，也可点「更改…」换路径并保留该子目录
- 列表顶部工具栏（播放全部/随机播放那一排）加「批量下载」按钮：进入勾选模式后每行左侧出现复选框，底部浮条显示「已选 N 首 / 全选 / 开始下载 / 退出」（全选针对整个列表，含未滚动到的歌曲）；点「开始下载」先弹文件夹选择框（默认定位到当前默认下载目录，本次选择的文件夹只用于这批任务，不改扩展设置）；确认后弹音质窗口，选「最高音质」（如无损 FLAC），某首歌没有该音质时自动降到下一等级，每个音质选项同时显示整批预计占用空间（如 `≈2.4GB`，按歌曲各音质体积汇总，缺体积信息时按常见歌曲体积估算）；选好音质后任务进入后台队列，可在「下载列表」查看进度与逐首结果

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

- **歌曲列表**：点爱心旁的下载图标 → 选音质 → 窗口立即关闭并在后台下载到默认目录（目录不存在会自动创建），进度在左侧栏「下载列表」查看。
- **下载列表**：左侧栏点「下载列表」查看所有下载记录（排队中 / 正在下载 / 已完成 / 下载失败）与进度条；下载过程不弹窗、不挡其他操作。
- **歌单整单下载**：歌单页点「下载歌单」→ 选保存文件夹 → 选最高音质，整张歌单进入后台队列，文件保存到「所选文件夹\歌单名\」。
- **列表批量下载**：列表顶部点「批量下载」→ 勾选歌曲（或点底部浮条「全选」）→「开始下载」→ 选保存文件夹 → 选最高音质；在歌单页内操作时会自动追加歌单同名子文件夹，缺少所选音质的歌曲自动降级，任务在后台逐首下载。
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
- 扩展设置页的「下载歌曲…」「批量下载…」仍走系统另存为；列表 / 歌单的后台下载直接使用所选绝对路径。

## 开发

```bash
npm install
npm run build                 # 产出 dist/ 和 build/music-downloader_v0.3.0.alix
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