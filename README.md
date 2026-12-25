# Notion Lense

A Buzz sidebar card that shows the team's priorities and the open actions from the weekly notes in Notion.

- **Priorities**: the first table starting with "Prio" in the newest weekly.
- **Actions**: unchecked to-dos under "Suivi des actions", as a list or one column per person.

The plugin holds no Notion key. It reads the team's feed, an n8n workflow (`n8n/notion-lense.json`) that reads the weeklies and writes ticks back to Notion. Without a connection it falls back to `~/.notionlense/data.json`, which `sync/sync.py` writes.

## Connect

Settings → Notion Lense → paste the connection code (`nl1.…`) you were given. On the Mac that runs the workflow, `~/.notionlense/connection.json` (`{"url", "key"}`) does the same.

## Local mode (no n8n)

1. Create `~/.notionlense/config.json`:
   ```json
   {"weeklies": "<Notion database id>", "tokenEnv": "NOTION_TOKEN"}
   ```
2. Run the sync with a Notion integration token in that variable:
   ```sh
   python3 sync/sync.py          # python3 sync/sync.py --selftest runs the parser checks
   ```
3. In Buzz: Settings → Plugins → Add → choose this folder.

With a connection, ticking an action ticks its to-do in Notion. In local mode, ticks stay on this computer.
