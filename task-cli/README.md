# 命令行任务管理工具

基于 Python 实现的简单任务管理 CLI，支持任务的创建、查看、更新、删除以及多条件筛选，并将数据持久化到本地 JSON 文件。

## 功能特性

- 任务属性：标题、描述、优先级（high / medium / low）、截止日期、完成状态
- 命令行子命令：`add`、`list`、`update`、`complete`、`delete`、`show`
- 支持按优先级、状态、关键词筛选，以及筛选“仅展示未完成且高优先级”的场景
- 数据持久化至 `tasks.json`（自动创建），程序重启后数据不会丢失

## 使用方式

1. **安装依赖**：仅依赖标准库，确保已安装 Python 3.8+
2. **查看帮助**：

   ```bash
   python task_cli.py -h
   ```

3. **新增任务**：

   ```bash
   python task_cli.py add --title "撰写周报" --priority high --due 2024-05-01 --description "附上项目进度"
   ```

4. **列出任务（未完成且高优先级）**：

   ```bash
   python task_cli.py list --status pending --priority high
   ```

5. **更新任务**：

   ```bash
   python task_cli.py update 1 --description "补充风险评估" --priority medium
   ```

6. **标记完成**：

   ```bash
   python task_cli.py complete 1 --status done
   ```

7. **删除任务**：

   ```bash
   python task_cli.py delete 1
   ```

## 数据文件

- 默认数据文件：`tasks.json`
- 每次操作都会自动保存，若文件损坏，可删除后重新运行程序生成空文件（旧数据将丢失）。

## 测试建议

- 结合不同子命令执行回归测试，确认 CRUD、筛选与状态切换逻辑正确
- 可使用 `python -m compileall task_cli.py` 进行语法检查
