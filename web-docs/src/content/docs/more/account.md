---
title: Account
description: Signing in to Feega is optional.
sidebar:
  order: 2
---

Everything works without an account. Signing in connects Feega to your account, for the cloud features that come later.

Sign in from the Feega logo menu in the editor: **Sign in to Feega** opens your browser. You can cancel while it waits. **Sign out** clears the session.

From a terminal, run `npx feega sign-in`. Your browser opens, you approve, and the browser hands the sign-in back to your computer by opening a one-time link on `127.0.0.1`: no browser setting is needed. The page that opens then says you can close the tab.

If the browser does not reach your computer within 90 seconds, or you run `npx feega sign-in --device`, the terminal prints a short code and a link instead. Open the link on any device, sign in, and approve the code; the terminal signs in once you do.

With `npx feega`, the session is stored on your machine in `~/.config/feega/session.json`, readable only by you.

## Projects across devices

While you are signed in, the editor tells your team which project you have open, so everyone sees one entry per project, whoever opened it and wherever.

- **What is sent:** the project name, its framework, the GitHub repository (`owner/name`) and the branch, and your computer's name, for example "Andreas MacBook Pro". The folder path never leaves your computer.
- **Who sees it:** the members of your team. Projects with a GitHub repository are matched by repository, so the same project opened on two computers is one entry. A project without a repository belongs to the person who opened it, and the team sees it by its name.
- **Presence:** every minute the editor reports that you are working on the project, on a computer or in the browser. A person counts as working if the last report is under three minutes old. The last time someone saved an edit to the source is kept too.
- **Links:** a link you share from a project is listed under that project.

Signed out, nothing is reported. A failed report never interrupts editing. This works the same in the VS Code extension, `npx feega`, the desktop app and the browser editor.
