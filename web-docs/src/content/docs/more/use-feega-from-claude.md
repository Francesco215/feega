---
title: Use Feega from Claude (remote MCP)
description: Add Feega as a custom connector in the Claude apps, on desktop or phone, to list your projects, read files and commit edits.
sidebar:
  order: 10
---

Feega runs a remote MCP server at `https://oh.feega.app/mcp`. Add it to Claude as a custom connector and Claude, including the mobile app, can work on your Feega projects without your computer being on.

This is separate from [`npx feega mcp`](/more/connect-your-agent-via-mcp/), which runs on your machine and reads the element you selected. Both keep working.

## Add the connector

1. Open Claude, then Settings, then Connectors.
2. Choose Add custom connector.
3. Name it Feega and enter `https://oh.feega.app/mcp`.
4. Claude opens Feega. Sign in if you are not, then press allow.

The connector is now available in every Claude app you are signed in to, including the phone.

## What Claude can do

| Tool | What it does |
|---|---|
| `list_projects` | Lists the projects of your teams, with repo, branch and last edit |
| `project_activity` | Shows who is working on a project now, and who edited it last |
| `read_file` | Reads a file from the project's GitHub repo, on its branch |
| `edit_file` | Commits a change to the project's branch. The commit message is `Edit via Feega MCP: <summary>` |
| `selection` | The element selected in an open session of the project |
| `changes` | The files changed in an open session of the project |
| `screenshot` | A screenshot of an open session of the project |

`selection`, `changes` and `screenshot` need a session: the project open in Feega, or a Live link. Without one, Claude is told to open the project in Feega or start a Live link.

## Access

Claude acts as you. It only sees projects of teams you belong to, and it can only touch a repo the Feega GitHub App is installed on. If it is not, `read_file` and `edit_file` say so and link to the install page.

`edit_file` commits straight to the project's branch. A protected branch refuses the commit.

## Disconnect

Remove the connector in Claude, under Settings, then Connectors. Feega stops accepting its tokens when you do.
