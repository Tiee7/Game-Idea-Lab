# 本地实验台

在仓库根运行 `python -m http.server 3000 --bind 127.0.0.1`，打开 http://127.0.0.1:3000/apps/ 。不需服务端模型或构建。锁定保留当前值，停用移除该维。固定种子和同一输入用于重抽复现。批量最多 50 条，候选不足或采样耗尽会返回较少条目。档案依赖同源 localStorage，请导出备份。

开发检查使用 Python 3.11+、Node 22.18+ 与 Chromium。先运行 `python -m pip install -r apps/requirements.txt`，若缺少系统 chromium 再运行 `python -m playwright install chromium`。

```sh
python apps/check.py
python -m unittest discover -s apps
node --test apps/*.test.mjs
python apps/smoke.py
```

最后一项在临时回环端口启动静态服务器、通过无头浏览器访问 /apps/，退出时关闭服务。
