import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter((r) => /^\d+\.\d+\.\d+/.test(r.ext_version));
const inst = new Map();
for (const r of rows) {
  if (!inst.has(r.install_id)) inst.set(r.install_id, []);
  inst.get(r.install_id).push(r);
}
let n = 0;
for (const [, evs] of inst) {
  if (!evs.some((r) => r.event === 'install') || !evs.some((r) => r.event === 'dev_server_failed')) continue;
  console.log(
    evs
      .filter((r) => !['session_start', 'session_end', 'error_webview'].includes(r.event))
      .slice(0, 8)
      .map((r) => r.event + (r.error_class ? '(' + r.error_class + ')' : ''))
      .join(' > ')
  );
  if (++n > 8) break;
}
