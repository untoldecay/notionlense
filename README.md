# Notion Lense

A Buzz sidebar card that shows the team's priorities and the open actions from the weekly notes in Notion.

- **Priorities**: the first table starting with "Prio" in the newest weekly.
- **Actions**: unchecked to-dos under "Suivi des actions", as a list or one column per person.

The plugin holds no Notion key. It reads `~/.notionlense/data.json`, which `sync/sync.py` writes.

## Setup

1. Create `~/.notionlense/config.json`:
   ```json
   {"weeklies": "<Notion database id>", "tokenEnv": "NOTION_TOKEN"}
   ```
2. Run the sync with a Notion integration token in that variable:
   ```sh
   python3 sync/sync.py          # python3 sync/sync.py --selftest runs the parser checks
   ```
3. In Buzz: Settings → Plugins → Add → choose this folder.

Ticked actions are saved on this computer only, until the sync can write them back to Notion.
