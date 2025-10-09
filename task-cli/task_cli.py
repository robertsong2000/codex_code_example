"""命令行任务管理工具。

用法示例：

  python task_cli.py add --title "写报告" --priority high --due 2024-05-01
  python task_cli.py list --status pending --priority high
  python task_cli.py update 3 --description "补充预算章节"
  python task_cli.py complete 3
  python task_cli.py delete 5

数据持久化到 task-cli/tasks.json。
"""

from __future__ import annotations

import argparse
import json
from dataclasses import dataclass, asdict
from datetime import datetime, date
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional


DATA_FILE = Path(__file__).with_name("tasks.json")
DATE_FMT = "%Y-%m-%d"
PRIORITY_CHOICES = {"low", "medium", "high"}


@dataclass
class Task:
    id: int
    title: str
    description: str
    priority: str
    due_date: Optional[str]
    completed: bool
    created_at: str
    updated_at: str

    @property
    def due(self) -> Optional[date]:
        if not self.due_date:
            return None
        return datetime.strptime(self.due_date, DATE_FMT).date()


def load_tasks() -> List[Task]:
    if not DATA_FILE.exists():
        return []

    try:
        with DATA_FILE.open("r", encoding="utf-8") as fh:
            raw = json.load(fh)
    except (json.JSONDecodeError, OSError) as exc:
        raise SystemExit(f"无法读取数据文件：{exc}")

    tasks: List[Task] = []
    for item in raw:
        try:
            tasks.append(Task(**item))
        except TypeError:
            continue
    return tasks


def save_tasks(tasks: Iterable[Task]) -> None:
    serialisable = [asdict(task) for task in tasks]
    try:
        with DATA_FILE.open("w", encoding="utf-8") as fh:
            json.dump(serialisable, fh, ensure_ascii=False, indent=2)
    except OSError as exc:
        raise SystemExit(f"写入数据文件失败：{exc}")


def parse_priority(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    normalised = value.lower()
    if normalised not in PRIORITY_CHOICES:
        choices = ", ".join(sorted(PRIORITY_CHOICES))
        raise SystemExit(f"优先级取值错误，应为：{choices}")
    return normalised


def parse_date(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    try:
        datetime.strptime(value, DATE_FMT)
    except ValueError:
        raise SystemExit(f"日期格式应为 YYYY-MM-DD：{value}")
    return value


def next_task_id(tasks: Iterable[Task]) -> int:
    try:
        return max(task.id for task in tasks) + 1
    except ValueError:
        return 1


def add_task(args: argparse.Namespace) -> None:
    tasks = load_tasks()
    now = datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")

    title = args.title.strip()
    if not title:
        raise SystemExit("标题不能为空。")

    priority = parse_priority(args.priority) or "medium"
    due_date = parse_date(args.due)

    new_task = Task(
        id=next_task_id(tasks),
        title=title,
        description=(args.description or "").strip(),
        priority=priority,
        due_date=due_date,
        completed=False,
        created_at=now,
        updated_at=now,
    )
    tasks.append(new_task)
    save_tasks(tasks)
    print(f"已创建任务 #{new_task.id}：{new_task.title}")


def list_tasks(args: argparse.Namespace) -> None:
    tasks = load_tasks()
    filtered = apply_filters(tasks, status=args.status, priority=args.priority, keyword=args.keyword)

    if args.overdue:
        today = datetime.utcnow().date()
        filtered = [task for task in filtered if task.due and task.due < today and not task.completed]

    if args.sort == "due":
        filtered.sort(key=lambda t: (t.due is None, t.due or date.max))
    elif args.sort == "priority":
        priority_order = {"high": 0, "medium": 1, "low": 2}
        filtered.sort(key=lambda t: (priority_order.get(t.priority, 99), t.due or date.max))
    else:
        filtered.sort(key=lambda t: t.id)

    if not filtered:
        print("没有匹配的任务。")
        return

    header = f"{'ID':<4} {'标题':<20} {'优先级':<6} {'截止日期':<12} {'状态':<6} 描述"
    print(header)
    print("-" * len(header))
    for task in filtered:
        status = "完成" if task.completed else "未完成"
        due = task.due_date or "—"
        desc = (task.description[:40] + "…") if len(task.description) > 41 else task.description
        print(f"{task.id:<4} {task.title:<20.20} {task.priority:<6} {due:<12} {status:<6} {desc}")


def apply_filters(tasks: Iterable[Task], status: str, priority: Optional[str], keyword: Optional[str]) -> List[Task]:
    result = list(tasks)

    if status == "pending":
        result = [task for task in result if not task.completed]
    elif status == "completed":
        result = [task for task in result if task.completed]

    if priority:
        priority = parse_priority(priority)
        result = [task for task in result if task.priority == priority]

    if keyword:
        keyword = keyword.strip().lower()
    if keyword:
        result = [
            task
            for task in result
            if keyword in task.title.lower() or keyword in task.description.lower()
        ]

    return result


def update_task(args: argparse.Namespace) -> None:
    tasks = load_tasks()
    task = find_task(tasks, args.task_id)

    updates: Dict[str, Any] = {}
    if args.title:
        title = args.title.strip()
        if not title:
            raise SystemExit("标题不能为空。")
        updates["title"] = title
    if args.description is not None:
        updates["description"] = args.description.strip()
    if args.priority:
        updates["priority"] = parse_priority(args.priority)
    if args.due is not None:
        updates["due_date"] = parse_date(args.due)
    if args.clear_due:
        updates["due_date"] = None
    if args.completed is not None:
        updates["completed"] = args.completed

    if not updates:
        print("未提供需要更新的字段。")
        return

    apply_updates(task, updates)
    save_tasks(tasks)
    print(f"任务 #{task.id} 已更新。")


def apply_updates(task: Task, updates: Dict[str, Any]) -> None:
    for key, value in updates.items():
        setattr(task, key, value)
    task.updated_at = datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")


def toggle_complete(args: argparse.Namespace) -> None:
    tasks = load_tasks()
    task = find_task(tasks, args.task_id)
    task.completed = args.completed
    task.updated_at = datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
    save_tasks(tasks)
    label = "完成" if args.completed else "未完成"
    print(f"任务 #{task.id} 状态已更新为 {label}。")


def delete_task(args: argparse.Namespace) -> None:
    tasks = load_tasks()
    task = find_task(tasks, args.task_id)
    remaining = [item for item in tasks if item.id != task.id]
    save_tasks(remaining)
    print(f"已删除任务 #{task.id}：{task.title}")


def show_task(args: argparse.Namespace) -> None:
    tasks = load_tasks()
    task = find_task(tasks, args.task_id)
    print(json.dumps(asdict(task), ensure_ascii=False, indent=2))


def find_task(tasks: Iterable[Task], task_id: int) -> Task:
    for task in tasks:
        if task.id == task_id:
            return task
    raise SystemExit(f"未找到编号为 {task_id} 的任务。")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="简单命令行任务管理工具")
    subparsers = parser.add_subparsers(dest="command")

    add_parser = subparsers.add_parser("add", help="新增任务")
    add_parser.add_argument("--title", required=True, help="任务标题")
    add_parser.add_argument("--description", help="任务描述")
    add_parser.add_argument("--priority", choices=sorted(PRIORITY_CHOICES), default="medium")
    add_parser.add_argument("--due", help="截止日期 YYYY-MM-DD")
    add_parser.set_defaults(func=add_task)

    list_parser = subparsers.add_parser("list", help="查看任务列表")
    list_parser.add_argument("--status", choices=["all", "pending", "completed"], default="pending")
    list_parser.add_argument("--priority", help="按优先级筛选")
    list_parser.add_argument("--keyword", help="标题或描述关键字")
    list_parser.add_argument("--overdue", action="store_true", help="仅展示已过期的未完成任务")
    list_parser.add_argument("--sort", choices=["id", "due", "priority"], default="id")
    list_parser.set_defaults(func=list_tasks)

    update_parser = subparsers.add_parser("update", help="更新任务信息")
    update_parser.add_argument("task_id", type=int, help="任务编号")
    update_parser.add_argument("--title", help="新的标题")
    update_parser.add_argument("--description", help="新的描述")
    update_parser.add_argument("--priority", help="新的优先级")
    update_parser.add_argument("--due", help="新的截止日期")
    update_parser.add_argument("--clear-due", action="store_true", help="移除截止日期")
    update_parser.add_argument(
        "--completed",
        choices=["true", "false"],
        help="设置完成状态",
    )
    update_parser.set_defaults(func=update_task, completed=None)

    complete_parser = subparsers.add_parser("complete", help="标记任务完成或未完成")
    complete_parser.add_argument("task_id", type=int, help="任务编号")
    complete_parser.add_argument(
        "--status",
        choices=["done", "pending"],
        default="done",
        help="目标状态",
    )
    complete_parser.set_defaults(func=toggle_complete)

    delete_parser = subparsers.add_parser("delete", help="删除任务")
    delete_parser.add_argument("task_id", type=int, help="任务编号")
    delete_parser.set_defaults(func=delete_task)

    show_parser = subparsers.add_parser("show", help="查看单个任务详情")
    show_parser.add_argument("task_id", type=int, help="任务编号")
    show_parser.set_defaults(func=show_task)

    return parser


def dispatch(args: argparse.Namespace) -> None:
    if not hasattr(args, "func"):
        raise SystemExit("请指定子命令。使用 -h 查看帮助。")

    if args.command == "update" and args.completed is not None:
        args.completed = args.completed == "true"

    if args.command == "complete":
        args.completed = args.status == "done"

    args.func(args)


def ensure_data_file() -> None:
    if not DATA_FILE.exists():
        save_tasks([])


def main(argv: Optional[List[str]] = None) -> None:
    ensure_data_file()
    parser = build_parser()
    args = parser.parse_args(argv)
    dispatch(args)


if __name__ == "__main__":
    main()
