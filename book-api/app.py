"""Simple in-memory book management API using Flask."""

from __future__ import annotations

import os
from functools import wraps
from typing import Any, Dict, List

from flask import Flask, jsonify, request


app = Flask(__name__)


API_KEY = os.environ.get("BOOKS_API_KEY", "secret-key")

BOOK_FIELDS = {"title", "author", "isbn", "publication_date", "stock"}

books: Dict[str, Dict[str, Any]] = {}


def require_api_key(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        provided_key = request.headers.get("X-API-Key")
        if provided_key != API_KEY:
            return jsonify({"error": "unauthorized", "message": "提供有效的 API Key。"}), 401
        return func(*args, **kwargs)

    return wrapper


@app.get("/")
def index():
    return jsonify({
        "message": "欢迎使用图书管理 API",
        "endpoints": {
            "list": "GET /books",
            "detail": "GET /books/<isbn>",
            "create": "POST /books",
            "update": "PUT /books/<isbn>",
            "delete": "DELETE /books/<isbn>",
        },
    })


@app.get("/books")
def list_books():
    return jsonify({"count": len(books), "items": list(books.values())})


@app.get("/books/<isbn>")
def get_book(isbn: str):
    book = books.get(isbn)
    if not book:
        return jsonify({"error": "not_found", "message": "未找到对应图书。"}), 404
    return jsonify(book)


@app.post("/books")
@require_api_key
def create_book():
    payload = request.get_json(silent=True) or {}
    is_valid, error = validate_payload(payload, require_all=True)
    if not is_valid:
        return error

    isbn = payload["isbn"].strip()
    if isbn in books:
        return (
            jsonify({"error": "conflict", "message": "ISBN 已存在，请勿重复添加。"}),
            409,
        )

    prepared = normalise_payload(payload)
    books[isbn] = prepared
    return jsonify(prepared), 201


@app.put("/books/<isbn>")
@require_api_key
def update_book(isbn: str):
    book = books.get(isbn)
    if not book:
        return jsonify({"error": "not_found", "message": "未找到对应图书。"}), 404

    payload = request.get_json(silent=True) or {}
    if not payload:
        return jsonify({"error": "invalid", "message": "请求体不能为空。"}), 400

    # Ensure ISBN in payload is consistent when provided
    if "isbn" in payload and payload["isbn"].strip() != isbn:
        return (
            jsonify({"error": "invalid", "message": "URL 与请求体 ISBN 不匹配。"}),
            400,
        )

    is_valid, error = validate_payload(payload, require_all=False)
    if not is_valid:
        return error

    resulting_stock = book["stock"]
    if "stock" in payload:
        resulting_stock = parse_stock(payload["stock"])
        if resulting_stock is None:
            return jsonify({"error": "invalid", "message": "库存必须为非负整数。"}), 400

    if book["stock"] == 0 and resulting_stock == 0:
        return (
            jsonify({"error": "insufficient_stock", "message": "库存为 0，请先补货后再修改。"}),
            409,
        )

    book.update(normalise_payload(payload, book))
    books[isbn] = book

    response = {"message": "图书已更新", "book": book}
    if book["stock"] == 0:
        response["warning"] = "库存为 0，请及时补货。"

    return jsonify(response)


@app.delete("/books/<isbn>")
@require_api_key
def delete_book(isbn: str):
    book = books.get(isbn)
    if not book:
        return jsonify({"error": "not_found", "message": "未找到对应图书。"}), 404

    if book["stock"] == 0:
        return (
            jsonify({"error": "insufficient_stock", "message": "库存为 0，不可删除。"}),
            409,
        )

    removed = books.pop(isbn)
    return jsonify({"message": "图书已删除", "book": removed})


def validate_payload(payload: Dict[str, Any], require_all: bool) -> Any:
    if not isinstance(payload, dict):
        return False, (jsonify({"error": "invalid", "message": "请求体必须为 JSON 对象。"}), 400)

    if require_all:
        missing = BOOK_FIELDS - payload.keys()
        if missing:
            return (
                False,
                (
                    jsonify(
                        {
                            "error": "invalid",
                            "message": f"缺少必要字段: {', '.join(sorted(missing))}",
                        }
                    ),
                    400,
                ),
            )

    elif not payload.keys() & BOOK_FIELDS:
        return (
            False,
            (
                jsonify({"error": "invalid", "message": "未提供可更新字段。"}),
                400,
            ),
        )

    if "title" in payload and not str(payload["title"]).strip():
        return False, (jsonify({"error": "invalid", "message": "标题不能为空。"}), 400)
    if "author" in payload and not str(payload["author"]).strip():
        return False, (jsonify({"error": "invalid", "message": "作者不能为空。"}), 400)
    if "isbn" in payload and not str(payload["isbn"]).strip():
        return False, (jsonify({"error": "invalid", "message": "ISBN 不能为空。"}), 400)

    if "stock" in payload:
        stock_value = parse_stock(payload["stock"])
        if stock_value is None:
            return False, (jsonify({"error": "invalid", "message": "库存必须为非负整数。"}), 400)

    return True, None


def normalise_payload(payload: Dict[str, Any], current: Dict[str, Any] | None = None) -> Dict[str, Any]:
    result = dict(current or {})

    if "title" in payload:
        result["title"] = str(payload["title"]).strip()
    if "author" in payload:
        result["author"] = str(payload["author"]).strip()
    if "isbn" in payload:
        result["isbn"] = str(payload["isbn"]).strip()
    if "publication_date" in payload:
        result["publication_date"] = str(payload["publication_date"]).strip()
    if "stock" in payload:
        result["stock"] = parse_stock(payload["stock"]) or 0

    return result


def parse_stock(value: Any) -> int | None:
    try:
        stock = int(value)
    except (TypeError, ValueError):
        return None
    return stock if stock >= 0 else None


def seed_data():
    sample: List[Dict[str, Any]] = [
        {
            "title": "Python 编程实践",
            "author": "李雷",
            "isbn": "978730000001",
            "publication_date": "2021-05-10",
            "stock": 5,
        },
        {
            "title": "数据结构与算法",
            "author": "韩梅梅",
            "isbn": "978730000002",
            "publication_date": "2020-09-01",
            "stock": 0,
        },
    ]
    for item in sample:
        books[item["isbn"]] = item


seed_data()


if __name__ == "__main__":
    app.run(debug=True)
