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

## 演化

选择模式后生成，批量探索沿用同一模式。定向须先锁定；混搭从未共同出现在同一案例的类型与身份取样；极限限制短局及步数；逆向把目标改为阻止对手；变异只动一个未锁维度。难度上限检查已知基因，自定义内容需自行复核。过滤冲突只覆盖已声明的边。

从创意档案恢复，修改后另存形成分支。杂交需先恢复第一份，选择另一份档案，至少两个可变维度有差异，交替继承差异项。档案中箭头可回到父节点。权重顺序见路线图，输入 0–100 并按总和归一化。将 evaluate-idea Skill 生成的 JSON 粘贴进未评估的收藏，或按模板填入人工评价。网页离线核对字段和依据 ID，语义由人审查。每节点保存一次原评估；调整权重只重算比较分。内置「潮汐邮路」是 Codex 设计预测示例，未经真人试玩。

## 策划与试玩

从「创意档案」展开策划文档。收藏项以基因为起点生成草案，编辑后立即导出 JSON；用 Codex 读取交接包与 skills/write-gdd/SKILL.md 完成规格和实现。网页不调用远程 API。已有完整策划的内置案例附试玩入口，也可直接打开 http://127.0.0.1:3000/apps/tide/ 。验收操作见 ideas/designs.json。
