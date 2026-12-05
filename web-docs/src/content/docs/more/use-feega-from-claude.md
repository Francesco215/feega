---
title: Use Feega from Claude (remote MCP)
description: Add Feega as a custom connector in the Claude apps, on desktop or phone, to list your projects, read files and edit them live in the editor you have open.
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
| `open_project` | Returns the link that opens a project in Feega Cloud, and the Live link when a session is already open |
| `read_file` | Reads a file from the open session's working copy. With no session open, from the project's GitHub repo, on its branch |
| `edit_file` | Writes a file in the open session, live. With no session open, commits to the project's branch with the message `Edit via Feega MCP: <summary>` |
| `selection` | The element selected in an open session of the project: source file and line, element and styles |
| `changes` | The edits made in an open session, the same rows as the Changes tab |
| `screenshot` | A screenshot of the preview of an open session |

## Open sessions

`selection`, `changes` and `screenshot` ask an editor that has the project open right now. There are two kinds, and Feega asks the one that was active most recently:

| Where the project is open | What you do |
|---|---|
| Feega on your computer, with a Live link | Press Share and start a Live link. Claude asks your editor through the link. |
| Feega Cloud in a browser tab | Open the project at `oh.feega.app/app`. Claude asks the open tab. |

If neither is open, Claude is told to open Feega locally with a Live link, or to open the project in the browser. If the one asked does not answer, Feega tries the other.

Only members of the project's team can ask, and only through a short-lived request Feega signs for that question. Answers never include paths on your computer, and a screenshot is capped in size. An editor that does not answer within 20 seconds is reported as not answering.

## Edit live from your phone

When the project is open in Feega, `edit_file` writes the file in that session instead of committing. Your dev server reloads, and the edit shows in the Changes list like any other, so Save, Open PR and revert work as usual. `read_file` reads the same working copy, so Claude sees edits you have not saved. Claude is told where the edit landed: the open session on your computer, or the Feega Cloud tab.

If the session is open but does not answer, Claude gets the error and nothing is committed to GitHub. Only when no session is open does `edit_file` commit to the branch, and it says so.

Claude cannot write outside the project folder, and cannot read or write `.env` files or anything inside `.git`.

To start a session from the phone, ask Claude to open the project. `open_project` returns the Feega Cloud link. Open it on the device where you want to watch: the Cloud editor starts in that browser, so Claude cannot start it for you, and it waits for you. Feega Cloud follows your plan: if your team needs a paid plan, Claude is told why instead of getting a link. Until a session is open, Claude's edits go to GitHub.

## Access

Claude acts as you. It only sees projects of teams you belong to, and it can only touch a repo the Feega GitHub App is installed on. If it is not, `read_file` and `edit_file` say so and link to the install page.

With no session open, `edit_file` commits straight to the project's branch. A protected branch refuses the commit.

## Disconnect

Remove the connector in Claude, under Settings, then Connectors. Feega stops accepting its tokens when you do.
