<p align="center"><img src="logo.png" width="104" alt="Simple PDF"></p>

# Simple PDF

An offline PDF reader and page organizer for macOS, Windows and Linux. 简洁的本地 PDF 阅读、整理和批注工具。

[Download / 下载](https://github.com/haoming-luo/SimplePDF/releases/latest) · [MIT](LICENSE)

## 使用

- macOS：解压后打开 Simple PDF.app。通用二进制，使用本地签名，未经 Apple 公证。建议使用新版 macOS。
- Windows x64：完整解压，打开 Simple PDF.exe，保留旁边的运行文件。
- Linux x64：解压后运行目录中的 ./SimplePDF。需要支持 Electron 的桌面环境和系统库。
- 离线单文件：使用新版 Chrome 或 Edge 打开 Simple PDF.html。

直接拖入一份或多份 PDF。标签切换来源，× 从工作区移除该文件，误关可以撤销。多个文件共用一个页面序列，默认导出整个工作区。

点击左侧缩略图后用 ↑ ↓ 翻页。底部可以适合宽度或显示整页。在「整理」中直接点选多页，再点取消，Shift 连选，空格预览。拖动排序，或点击「保留所选」。合并按各文件原页码取页，留空表示全部。导出支持 1,3-5、逐页、固定页数或以分号分组。

右键点击纸面可定位插入文字、图片或签名。勾选保存时，最多三个常用签名以图片形式保存在本机应用或浏览器存储中，未单独加密，请勿在共享设备上保存。点击常用签名旁的 × 移除。签名不是证书签名。请保留原件；重新导出可能影响数字签名，重排后应检查表单和链接。扫描件不含自动 OCR。

## Build

Run `python3 build.py` for the standalone HTML. On macOS with Swift command line tools, Python 3 and Pillow installed, run `bash mac-build.sh`. Windows and Linux desktop bundles are built by the Desktop packages workflow. Run `node smoke.cjs` with Playwright and Chrome installed to exercise the offline build with generated documents.

The application code is MIT licensed. Third-party components keep their licenses: pdf-lib and JSZip (MIT option), PDF.js (Apache-2.0, adapted for offline bundling), bundled fonts and codecs (see vendor), and Electron (see desktop distributions).
