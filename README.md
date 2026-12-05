# BenchRelay（台架接力）—— 多仪器协同测试与数据回放平台

用 MoonBit 调度由被测设备主动发起的台架测试。FPGA 通过单向串口宣布工况并上报数据，电脑通过独立通道控制仪器。公开工程包含调度内核、演示协议、串口适配器和可回放的合成样例。实际板卡协议由私有解码器接入。

## Windows 图形界面

运行 `moon build --target js` 和 `node gui/build.mjs` 后，用桌面 Edge 或 Chrome 打开 `_build/BenchRelay.html`。页面可离线使用。顶部「实机串口采集」选择真实串口、设置波特率后接收 8N1 原始字节，实时显示字节数和最近 128 字节，停止后可保存二进制文件。此入口不向板卡发命令；电源联动仍由下方串口适配器按实际设备协议执行。下方回放使用同一 MoonBit 内核，支持演示与本地 plan.json、events.ndjson。

## 复现实验

安装 MoonBit 和 Node.js 22 或更新版本。在仓库根目录执行：

```sh
moon test --target js
moon build --target js
node --test tests/plan.test.mjs tests/wire.test.mjs tests/replay.test.mjs
node tests/check-compiled.mjs
node examples/generate.mjs | node host/run.mjs examples/plan.json
```

输出是逐行 JSON。若构建目录与默认值不同，将编译出的 `cmd/bridge/bridge.js` 路径作为最后一个参数传给 `host/run.mjs` 或 `tests/check-compiled.mjs`。

| 合成场景 | 输入 | 预期结果 |
| --- | --- | --- |
| 单电源 MRAM 重复读 | 100 轮，每轮 16 bit，仅第 38 轮反转 1 bit | 100 轮齐全，误码率 1/1600 |
| 双电源器件 | 两路各自回读，第一轮时序不确定，第二轮有采样时间，附重复帧 | 已收 2 轮，1 轮时序不确定，重复帧剔除，有效位数 16 |
| 断线后回放 | 仅收到第 10 轮，无结束帧 | 已收 1 轮、缺失 99 轮、有效 BER 为 null |

`observed` 统计载荷完整且序号唯一的轮次。`uncertain` 计入 observed，同时从有效 BER 的分子和分母中排除。`sample-result` 仍保留每次比对的错误位数。数据长度不匹配时生成拒绝记录，允许后续完整帧补交。

## 接入设备

配置文件示例见 `examples/plan.json`、`examples/rig.json`。演示协议的帧为 `C 组号 工况名`、`D 组号 从零计的轮号 十六进制数据`、`E 组号`，每帧以换行结束。工况名在本机计划中映射到目标、读回容差和稳定时间。组号在一次运行中单调递增，轮号允许乱序。自定义解码器由 rig.decoder 指定，为 JS 模块，导出 makeDecoder(emit)，返回 push(chunk) 与 finish()。未完成的数据应报告截断。

串口模式需额外安装依赖 `npm install`。内置电源适配器只适用于已确认支持以 LF 结尾的 `VOLT <伏>`、`MEAS:VOLT?` 的独立串口电源，使用已选通道，输出使能由操作者设置。先按实际设备校对命令、量程、限流、波特率、端口和断线后的输出策略。软件退出时关闭连接，物理电源可能保持最后一次设定。运行示例（末项为编译出的 JS 路径）：

```sh
node host/live.mjs examples/plan.json my-rig.json run-001 _build/js/debug/build/cmd/bridge/bridge.js
```

每次使用新目录。产生 `dut.ndjson`（原始字节）、`events.ndjson`（规范事件）、`results.ndjson`（调度与统计）、`plan.json`。回放时按原顺序把 events.ndjson 输入 host/run.mjs，使用同一份 plan.json。回放只输出调度决定。

## 采样时序

电脑持续接收 FPGA 字节。电源写命令返回只表示命令交给串口。调度器按标识归属回读，在规定容差内经过设定时间且再次获得读数后判为就绪。多个仪器分别满足条件后才开放该组的有效统计。超过 1500 ms 未获新回读时，当前样本的仪器证据过期；下一次回读重新计算稳定窗口。超差读数撤销就绪；间隔内的模拟瞬态无法由离散回读完整观测。

公开串口帧没有采样时间，因此真实接收的样本默认标为时序不确定。私有解码器只有在测量时钟已对齐、且有采样起点下界证据时才提供 started_ms（与主机进程同一相对毫秒时基）。到达时刻不能替代它。内置电源读回查询超时后停止整次运行；公开协议没有电脑发向 FPGA 的等待或重试命令。

## 实现范围

MoonBit 在 engine、evidence、capture、mram 模块完成工况状态、仪器就绪、采样归属、去重和位级误差统计。Node.js 处理串口、文件和回放输入。新仪器可将温度、电压等量映射为配置中约定的整数单位；现场驱动需按设备协议编写。MIT 许可证。开发使用了 AI 辅助。公开仓库仅含本项目源码与合成样例。
