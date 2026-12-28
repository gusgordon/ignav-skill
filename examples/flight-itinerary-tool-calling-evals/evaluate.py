"""Export unlabeled flight prompts, inspect calls and score first decisions offline."""

import argparse
import json
from pathlib import Path

DATA = Path(__file__).parent / "data" / "test.jsonl"
ACTIONS = {"call", "clarify", "unsupported", "answer"}


def load(path):
    rows = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        key = row["id"]
        if key in rows or row.get("action") not in ACTIONS:
            raise ValueError(f"Duplicate ID or invalid action at {key}")
        rows[key] = row
    return rows


def example(row):
    if row["action"] != "call":
        return {"action": row["action"], "review": row["review"]}
    params = {"name": row["tool"], "arguments": json.loads(row["arguments_json"])}
    field = "query" if row["method"] == "GET" else "body"
    return {
        "mcp": {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": params},
        "rest": {
            "method": row["method"],
            "path": row["path"],
            "operationId": row["operation_id"],
            field: json.loads(row["parameters_json"]),
        },
        "review": row["review"],
    }


def score(cases, predictions, mode):
    if unknown := predictions.keys() - cases.keys():
        raise ValueError(f"Unknown IDs: {sorted(unknown)}")
    name, fields = ("tool", "arguments_json") if mode == "mcp" else ("operation_id", "parameters_json")
    calls = actions = selected = exact = unnecessary = 0
    misses = []
    for key, row in cases.items():
        pred = predictions.get(key, {})
        expected = row["action"] == "call"
        calls += expected
        correct = pred.get("action") == row["action"]
        if expected:
            match = correct and pred.get(name) == row[name]
            selected += match
            args = json.dumps(
                pred.get("arguments"), separators=(",", ":"), sort_keys=True,
                ensure_ascii=False, allow_nan=False,
            )
            valid = match and args == row[fields]
            exact += valid
        else:
            attempted = pred.get("action") == "call" or any(
                pred.get(k) for k in ("tool", "operation_id", "arguments")
            )
            unnecessary += attempted
            correct = valid = correct and not attempted
        actions += correct
        if not valid:
            misses.append(key)
    return {
        "submitted": len(predictions),
        "cases": len(cases),
        "correct_action": actions,
        "calls_expected": calls,
        "correct_selection": selected,
        "exact_calls": exact,
        "no_call_expected": len(cases) - calls,
        "unnecessary_calls": unnecessary,
        "review_ids": misses,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["prompts", "example", "mcp", "rest"])
    parser.add_argument("value", nargs="?", help="Example ID or predictions JSONL path")
    args = parser.parse_args()
    cases = load(DATA)
    if args.mode == "prompts":
        for key, row in cases.items():
            print(json.dumps({"id": key, "prompt": row["prompt"]}, ensure_ascii=False))
        return
    if args.mode == "example":
        if args.value not in cases:
            parser.error("Provide an example ID such as F001")
        result = example(cases[args.value])
    else:
        if not args.value:
            parser.error("Provide a predictions file")
        result = score(cases, load(Path(args.value)), args.mode)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
