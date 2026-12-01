---
title: Use Feega Cloud with your local agent
description: Run npx feega connect so Claude Code, Cursor or Codex on your computer edit a Feega Cloud session, with the browser updating live.
sidebar:
  order: 8
---

Feega Cloud runs your app in the browser. `npx feega connect` brings the same session to your computer, so the coding agent you already use works on it.

## Connect

1. In Feega Cloud, open the repo and choose **use with local agent**.
2. Copy the command and run it in a terminal:

```bash
npx feega connect <code>
```

3. The dialog turns to **connected** with your computer's name.

The code is valid for 15 minutes and opens only that session. Feega clones the repo and branch into a new folder, or uses the folder you are in when it is the same repo on the same branch. Ctrl+C leaves the session.

## How edits flow

- Your agent edits files as usual. Each saved file reaches the browser and the preview reloads it live.
- Edits made in the browser are written to your folder.
- When two people change the same file, the last write wins.
- Dependencies, `.git` and build output are never synced.

## What your agent can read

Add the MCP server once, as in [Connect your agent via MCP](/more/connect-your-agent-via-mcp/), and start the agent in the connected folder.

| Tool | In a Cloud session |
|---|---|
| `feega_selection` | The element last selected in the Cloud page, by file and line. |
| `feega_session` | `cloud`, the repo, branch, folder and the people in the session. |
| `feega_context` | The same as `feega_selection`. |
| `feega_editors` | Lists the connected folder next to local editors. |

`feega_screenshot` and `feega_changes` answer only for a local editor.
