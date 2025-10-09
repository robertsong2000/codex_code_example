# 项目概览

该仓库包含一组独立的示例项目与工具，涵盖前端交互、可视化、后端 API 以及系统编程等主题。以下按目录分类说明：

## 前端与可视化

- `whack-a-mole/`：打地鼠小游戏，包含 3×3 网格、得分与倒计时逻辑。
- `csv-analyzer/`：CSV 数据分析器，支持文件上传、筛选、排序、统计与导出。
- `panda-cyclist.svg`：骑自行车的大熊猫矢量插画，可直接在浏览器查看。
- `rotating-box-gravity.html`：Canvas 物理模拟，展示旋转方框内小球的重力运动。
- `pomodoro-timer/`：番茄钟专注网页，提供可配置的工作与休息时长、自动循环与统计显示。

## 后端与命令行工具

- `book-api/`：基于 Flask 的图书管理 REST API，带 API Key 权限、库存校验与内存字典存储。
- `task-cli/`：Python 命令行任务管理工具，实现任务 CRUD、筛选、排序与 JSON 持久化。

## 系统与底层编程

- `memory-pool/`：线程安全的 C 语言内存池管理器，包含单元测试与并发压力示例。

## 使用提示

- 各目录均自带独立的说明或代码入口，可根据需要进入对应目录阅读或运行。
- C、Python、前端示例互不依赖，可单独编译或在浏览器中打开。
- 若编译 `memory-pool`，可执行 `gcc -std=c99 -Wall -Wextra -pthread memory_pool.c memory_pool_test.c -o pool_test` 后运行 `./pool_test`。

如需更多功能或帮助，可在相应目录基础上继续扩展。
