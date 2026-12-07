# Sandbox snapshots

Only the current base snapshot (`SANDBOX_BASE_SNAPSHOT_ID`) is kept. Project sandboxes are created
not persistent: stopping one keeps no snapshot, and opening a stopped project creates it again from
the base. The reaper deletes every other snapshot older than one hour and logs each as
`delete_snapshot`.

| Case | What to do |
|---|---|
| New base | `npx tsx scripts/sandbox-base.ts`, set the printed id, verify an open, then run the printed `vercel sandbox snapshots delete <old id>` |
| Test or harness sandbox | Delete the sandbox with its snapshots (`sandbox.delete({ deleteOrphanSnapshots: true })`), never a bare stop |
| Check storage | `vercel sandbox snapshots ls`, or `/app/admin/stats/sandboxes` (alert over 5 GB) |
| Leftover snapshot | `vercel sandbox snapshots delete <id>`, or wait for the reaper |
