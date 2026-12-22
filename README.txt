中文朗读器 · 手机独立版(安卓 APK)

【怎么得到 APK —— 用 GitHub 免费云端打包,不用装任何开发环境】
1. 注册 / 登录 github.com(免费)
2. 右上角「+」→ New repository,名字随便(如 zh-reader-app),选 Private,点 Create
3. 在新仓库页面点「uploading an existing file」,把本文件夹里的【所有文件和文件夹】拖进去
   (包含隐藏文件夹 .github,里面有 workflows/build-apk.yml)
   提交(Commit changes)
   如果上传后没有看到 .github 文件夹:点 Add file → Create new file,文件名输入
   .github/workflows/build-apk.yml ,把本文件夹里同名文件的内容粘进去并提交
4. 点仓库顶部 Actions → 左侧 Build APK → 右侧 Run workflow → 等 5~10 分钟变绿色 ✔
5. 点进这次运行记录,页面底部 Artifacts 里下载 zh-reader-apk(zip),解压得到 app-debug.apk
6. 把 apk 发到手机安装(需允许「安装未知来源应用」)。若显示红色 ✖,把报错日志发给我。

【第一次打开】
App 会自动弹出设置,选「千问(阿里百炼)」填 API Key、业务空间 ID、地域,点「验证并启用」。
(也可以选 Azure。免费 Edge 语音在手机独立版里用不了。)

【和电脑版的区别】
- 支持:EPUB、TXT、粘贴文本、书架、目录、逐句高亮、读完自动下一章、睡眠定时、千问/Azure 全部音色和情感风格
- 不支持:PDF(请先转成 EPUB/TXT)、导出 MP3、免费 Edge 语音
- 书和阅读进度都保存在手机里;卸载 App 会一并删除
- 锁屏后系统可能暂停朗读,听书请保持亮屏,或在系统设置里允许本 App 后台运行
