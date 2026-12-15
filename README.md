<p align="center"><img src="logo.png" width="104" alt="Simple PDF"></p>

# Simple PDF

An offline PDF reader and page organizer for macOS, Windows and Linux. 简洁的本地 PDF 阅读、整理和批注工具。

[Download / 下载](https://github.com/haoming-luo/SimplePDF/releases/latest) · [MIT](LICENSE)

## 使用

- macOS：解压后打开 Simple PDF.app。通用二进制，使用本地签名，未经 Apple 公证。建议使用新版 macOS。
- Windows x64：完整解压，打开 Simple PDF.exe，保留旁边的运行文件。
- Linux x64：解压后运行目录中的 ./SimplePDF。需要支持 Electron 的桌面环境和系统库。
- 离线单文件：使用新版 Chrome 或 Edge 打开 Simple PDF.html。

⇧⌘S（Windows / Linux：Ctrl+Shift+S）另存为 PDF。阅读时保存当前标签，整理时保存整个工作区。⌘S 打开导出选项，可单独提取所选页面。

直接拖入一份或多份 PDF。标签切换来源，× 从工作区移除该文件，误关可以撤销。阅读时各标签独立滚动、搜索和导出；切到「整理」可跨文件排序和合并。

阅读侧栏只用于选页和导航，点击缩略图后用 ↑ ↓ 翻页。排序请进入「整理」。底部可以适合宽度或显示整页。在「整理」中直接点选多页，再点取消，Shift 连选，空格预览。拖动页面排序，从空白处拖动框选，Shift 追加，⌘/Ctrl 切换，Esc 取消。合并默认带入选区，按各文件原页码取页，留空表示全部。交叉合并会依次从各文件取一页，支持两份及以上 PDF，较长文件的剩余页面继续按顺序输出。「合并并导出 PDF」直接保存新文件，不改变工作区。导出支持 1,3-5、逐页、固定页数或以分号分组。

「整理 → 页码」可选位置、字体、字号、开始页和起始编号。例如跳过封面，从第 2 页开始，起始编号填 1。应用后可重新设置或移除本次添加的页码。导出后页码是 PDF 正文的一部分。

「整理 → 添加目录」按实际页序填写页码、标题和级别。回车添加下一条，支持同页多个标题。阅读时可在左侧目录跳转或编辑。导出为 PDF 书签，不插入额外的目录页。

右键点击纸面可定位插入文字、图片或签名。勾选保存时，最多三个常用签名以图片形式保存在本机应用或浏览器存储中，未单独加密，请勿在共享设备上保存。点击常用签名旁的 × 移除。签名不是证书签名。请保留原件；重新导出可能影响数字签名，重排后应检查表单和链接。无文字层或仅带页码的扫描页停留片刻后自动识别，可直接拖选、复制与高亮；识别失败可点「重新识别」。Mac 使用系统识别，Windows、Linux 和离线 HTML 使用内置的 Tesseract.js-core 6.0.0 与简体中文、英文 tessdata_fast（Apache-2.0），无需联网。结果只在当前会话可选、可查，请核对识别文字。

## Build

Run `python3 build.py` for the standalone HTML. On macOS with Swift command line tools, Python 3 and Pillow installed, run `bash mac-build.sh`. Windows and Linux desktop bundles are built by the Desktop packages workflow. Run `node smoke.cjs` with Playwright and Chrome installed to exercise the offline build with generated documents.

The application code is MIT licensed. Third-party components keep their licenses: pdf-lib and JSZip (MIT option), PDF.js (Apache-2.0, adapted for offline bundling), bundled fonts and codecs (see vendor), and Electron (see desktop distributions).
