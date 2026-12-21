#!/usr/bin/env python3
"""Read the weekly pages in Notion and write ~/.notionlense/data.json for the plugin.

Config (~/.notionlense/config.json, never committed):
  {"weeklies": "<Notion database id>", "tokenEnv": "NOTION_TOKEN"}
The token is read from that environment variable; this script never stores it.

What it reads, in each weekly:
  - Priorities: the first table whose header starts with "Prio" (Prio | Chantier | Qui),
    taken from the newest weekly that has one.
  - Actions: every unchecked to-do under a heading_3 inside "Suivi des actions".
    The heading names the owner (Cam, Guigz, Agent, Ensemble); a "Cam : ..." prefix wins.
"""
import json, os, re, sys, urllib.request, urllib.error
from pathlib import Path

HOME = Path(os.environ.get("NOTIONLENSE_HOME", Path.home() / ".notionlense"))
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def api(method, path, body=None):
    req = urllib.request.Request(
        "https://api.notion.com/v1/" + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": "Bearer " + TOKEN, "Notion-Version": "2022-06-28",
                 "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(req, timeout=30))
    except urllib.error.HTTPError as e:
        sys.exit(f"Notion {e.code} on {path}: {e.read().decode()[:200]}")


def children(block_id):
    out, cursor = [], None
    while True:
        q = f"blocks/{block_id}/children?page_size=100" + (f"&start_cursor={cursor}" if cursor else "")
        d = api("GET", q)
        out += d["results"]
        cursor = d.get("next_cursor")
        if not cursor:
            return out


def text(rich):
    return "".join(r["plain_text"] for r in rich or [])


def who(label):
    """Initials of the owners a label names: C, G, A (agents), CG (both)."""
    s = label.lower()
    if "agent" in s or "🤖" in label:
        return "A"
    cam, guigz = "cam" in s, "guigz" in s
    if "ensemble" in s or "together" in s or (cam and guigz):
        return "CG"
    return "C" if cam else "G" if guigz else ""


PREFIX = re.compile(r"^\s*((?:cam|guigz|ensemble|together)(?:\s*(?:\+|&|ou|et)\s*(?:cam|guigz))?)\s*:\s*", re.I)
ISSUE = re.compile(r"(?:issue(?:\s+github)?\s*)#(\d+)", re.I)


def moved(todo):
    """Carried over to a newer weekly: the line ends with "↗ <link>"."""
    return "↗" in text(todo["to_do"]["rich_text"])


def action(todo, owner, weekly):
    raw = text(todo["to_do"]["rich_text"]).strip()
    m = PREFIX.match(raw)
    if m:
        owner, raw = who(m.group(1)) or owner, raw[m.end():]
    issue = ISSUE.search(raw)
    title = ISSUE.sub("", raw).strip()
    title = re.split(r"(?<=[.!?])\s", title, maxsplit=1)[0].rstrip(" .:;,")  # first sentence only
    return {
        "id": todo["id"], "title": title[:1].upper() + title[1:], "full": raw, "owner": owner or "CG",
        "weekly": weekly["title"], "date": weekly["date"], "url": weekly["url"],
        "chip": {"label": f"Issue #{issue.group(1)}", "tone": "open"} if issue else None,
    }


def read_weekly(page):
    p = page["properties"]
    title = text(next(v for v in p.values() if v["type"] == "title")["title"])
    start = (p.get("Date", {}).get("date") or {}).get("start") or page["created_time"][:10]
    y, mo, d = map(int, start.split("-"))
    weekly = {"title": title, "date": start, "label": f"{d} {MONTHS[mo - 1]}", "url": page["url"]}
    actions, priorities, in_actions, owner = [], None, False, ""

    def walk(blocks):
        nonlocal in_actions, owner, priorities
        for b in blocks:
            t = b["type"]
            if t == "heading_2":
                in_actions = "suivi des actions" in text(b[t]["rich_text"]).lower()
            elif t == "heading_3" and in_actions:
                owner = who(text(b[t]["rich_text"]))
            elif t == "to_do" and in_actions and not b[t]["checked"] and not moved(b):
                actions.append(action(b, owner, weekly))
            elif t == "table" and priorities is None:
                rows = [[text(c) for c in r["table_row"]["cells"]] for r in children(b["id"])]
                if rows and rows[0] and rows[0][0].lower().startswith("prio"):
                    priorities = [{"prio": r[0], "title": r[1], "owner": who(r[2]) if len(r) > 2 else ""}
                                  for r in rows[1:] if any(r)]
            if b.get("has_children") and t in ("column_list", "column", "toggle", "callout"):
                walk(children(b["id"]))

    walk(children(page["id"]))
    for a in actions:
        a["dateLabel"] = weekly["label"]
    return weekly, priorities, actions


def main():
    global TOKEN
    cfg = json.loads((HOME / "config.json").read_text())
    TOKEN = os.environ.get(cfg.get("tokenEnv", "NOTION_TOKEN"), "")
    if not TOKEN:
        sys.exit(f"Set {cfg.get('tokenEnv', 'NOTION_TOKEN')} to a Notion integration token.")
    pages = api("POST", f"databases/{cfg['weeklies']}/query",
                {"sorts": [{"property": "Date", "direction": "descending"}], "page_size": 20})["results"]
    out = {"version": 1, "syncedAt": None, "priorities": [], "prioritiesFrom": None, "actions": []}
    for page in pages:
        weekly, prios, actions = read_weekly(page)
        if prios and not out["priorities"]:
            out["priorities"], out["prioritiesFrom"] = prios, weekly
        out["actions"] += actions
    from datetime import datetime, timezone
    out["syncedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    tmp = HOME / "data.json.tmp"
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    tmp.replace(HOME / "data.json")  # atomic: the plugin never reads half a file
    print(f"{len(out['priorities'])} priorities, {len(out['actions'])} open actions")


def _selftest():
    assert who("👤 Cam") == "C" and who("👥 Ensemble") == "CG" and who("🤖 Agent") == "A"
    assert who("Cam + Guigz") == "CG" and who("👤 Guigz") == "G"
    w = {"title": "W", "date": "2026-12-18", "url": "u", "label": "18 Dec"}
    td = lambda s: {"id": "x", "to_do": {"rich_text": [{"plain_text": s}], "checked": False}}
    assert moved(td("Session discovery. ↗ Weekly 18 déc.")) and not moved(td("Session discovery."))
    a = action(td("Cam : bug de space. Issue GitHub #19 corrigé."), "CG", w)
    assert a["owner"] == "C" and a["chip"]["label"] == "Issue #19" and a["title"] == "Bug de space", a
    assert action(td("Ensemble : session Capture."), "C", w)["owner"] == "CG"
    print("ok")


if __name__ == "__main__":
    _selftest() if "--selftest" in sys.argv else main()
