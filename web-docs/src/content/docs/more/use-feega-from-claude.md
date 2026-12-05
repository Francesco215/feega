---
title: Use Feega from Claude (remote MCP)
description: Add Feega as a custom connector in the Claude apps, on desktop or phone, to list your projects, read files and commit edits.
sidebar:
  order: 10
---

Feega runs a remote MCP server at `https://oh.feega.app/mcp`. Add it to Claude as a custom connector and Claude, including the mobile app, can work on your Feega projects without your computer being on.

This is separate from [`npx feega mcp`](/more/connect-your-agent-via-mcp/), which runs on your machine and reads the element you selected. Both keep working.

## Add the connector

The fastest way is the button. In Feega Cloud at [oh.feega.app/app](https://oh.feega.app/app), choose **Add to Claude.ai** under Use Feega from Claude. It opens this link in a new tab:

```
https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Feega&connectorUrl=https%3A%2F%2Foh.feega.app%2Fmcp
```

Confirm the connector in Claude. Feega asks you to sign in if you are not, then press allow. You sign in through OAuth, so there is no token to copy or paste.

To do it by hand:

1. Open Claude, then Settings, then Connectors.
2. Choose Add custom connector.
3. Name it Feega and enter `https://oh.feega.app/mcp`.
4. Claude opens Feega. Sign in if you are not, then press allow.

The connector is now available in every Claude app you are signed in to, including the phone.

## Add it to Claude Code

Pick one.

One command:

```bash
claude mcp add --transport http feega https://oh.feega.app/mcp
```

The plugin, which adds the same connector and the Feega skill. Run these in Claude Code:

```
/plugin marketplace add andreabuttarelli/feega
/plugin install feega@feega
```

The first time Claude Code uses Feega, it opens the browser for you to sign in.

## Ask any agent to set it up

Paste this into your agent:

```
set up feega — https://www.feega.app/llms.txt
```

The page tells the agent which of the steps above fits the client it runs, including a config for other MCP clients. It contains no token. You sign in in the browser the first time.

You find the same buttons and copy fields in Feega Cloud at `oh.feega.app/app`, and in the editor under the Feega menu, **Connect your agent**.

## What Claude can do

| Tool | What it does | Kind |
|---|---|---|
| `list_projects` | Lists the projects of your teams, with repo, branch and last edit | Read only |
| `project_activity` | Shows who is working on a project now, and who edited it last | Read only |
| `read_file` | Reads a file from the project's GitHub repo, on its branch | Read only |
| `edit_file` | Commits a change to the project's branch. The commit message is `Edit via Feega MCP: <summary>` | Writes |
| `selection` | The element selected in an open session of the project: source file and line, element and styles | Read only |
| `changes` | The edits made in an open session, the same rows as the Changes tab | Read only |
| `screenshot` | A screenshot of the preview of an open session | Read only |

## Examples

- "List my Feega projects." Claude calls `list_projects`.
- "Who is working on Landing right now?" Claude calls `project_activity`.
- "Read `src/lib/Hero.svelte` in Landing and make the heading larger." Claude reads the file, then commits the change.
- "What element do I have selected in Landing?" Claude calls `selection` and answers with the file and line.
- "Show me the preview of Landing." Claude calls `screenshot`.

`edit_file` is the only tool that writes. Claude marks it as a change and asks you before it runs.

## Open sessions

`selection`, `changes` and `screenshot` ask an editor that has the project open right now. There are two kinds, and Feega asks the one that was active most recently:

| Where the project is open | What you do |
|---|---|
| Feega on your computer, with a Live link | Press Share and start a Live link, which needs a Feega Cloud seat. Claude asks your editor through the link. |
| Feega Cloud in a browser tab | Open the project at `oh.feega.app/app`. Claude asks the open tab. |

If neither is open, Claude is told to open Feega locally with a Live link, or to open the project in the browser. If the one asked does not answer, Feega tries the other.

Only members of the project's team can ask, and only through a short-lived request Feega signs for that question. Answers never include paths on your computer, and a screenshot is capped in size. An editor that does not answer within 20 seconds is reported as not answering.

## Access

Claude acts as you. It only sees projects of teams you belong to, and it can only touch a repo the Feega GitHub App is installed on. If it is not, `read_file` and `edit_file` say so and link to the install page.

`edit_file` commits straight to the project's branch. A protected branch refuses the commit.

It needs the member role or higher in the project's team. A viewer can read but not edit.

Feega never writes, through the connector, to files that run code or hold settings: `.github/`, `.vscode/`, `.husky/`, `.devcontainer/`, `package.json`, `.npmrc` and similar. It never reads or writes `.env` files, `.git/`, SSH or cloud credentials, or key files. Change those yourself.

## Data and support

Feega keeps your sign-in tokens, as hashes, and nothing else about your requests. File contents, edits, selections and screenshots pass through to answer Claude and are not stored. See the [privacy policy](https://www.feega.app/privacy). Questions: support@feega.app.

## Disconnect

Remove the connector in Claude, under Settings, then Connectors. Feega stops accepting its tokens when you do.
