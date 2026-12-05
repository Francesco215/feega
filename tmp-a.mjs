import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter((r) => /^\d+\.\d+\.\d+/.test(r.ext_version));
console.log('rows', rows.length);
const by = (arr, f) => {
  const m = {};
  for (const r of arr) {
    const k = f(r);
    m[k] = (m[k] || 0) + 1;
  }
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};
console.log('events w/ error_class', JSON.stringify(by(rows.filter((r) => r.error_class), (r) => `${r.event}:${r.error_class}`)));
console.log('area by event', JSON.stringify(by(rows.filter((r) => r.area), (r) => `${r.event}:${r.area}`)));
const inst = new Map();
for (const r of rows) {
  if (!inst.has(r.install_id)) inst.set(r.install_id, []);
  inst.get(r.install_id).push(r);
}
console.log('installs', inst.size);
const has = (evs, e) => evs.some((r) => r.event === e);
const count = (e) => [...inst.values()].filter((evs) => has(evs, e)).length;
for (const e of ['install', 'opened', 'session_start', 'project_detected', 'no_project', 'framework_unsupported', 'preview_ready', 'dev_server_failed', 'element_selected', 'edit', 'first_edit', 'edit_reverted']) console.log(e, count(e));
const withInstall = [...inst.entries()].filter(([, evs]) => has(evs, 'install'));
console.log('installs w/ install event', withInstall.length);
const first = (evs, e) => evs.find((r) => r.event === e)?.created_at;
const c2 = (e) => withInstall.filter(([, evs]) => has(evs, e)).length;
for (const e of ['opened', 'project_detected', 'no_project', 'framework_unsupported', 'preview_ready', 'dev_server_failed', 'element_selected', 'edit', 'first_edit']) console.log('  after install:', e, c2(e));
const days = (evs) => new Set(evs.map((r) => r.created_at.slice(0, 10))).size;
console.log('multi-day among install', withInstall.filter(([, evs]) => days(evs) > 1).length);
const sample = withInstall[5][1].slice(0, 25).map((r) => `${r.created_at.slice(11, 19)} ${r.event} ${r.error_class ?? ''} ${r.step ?? ''}`);
console.log(sample.join('\n'));
const ds = withInstall.filter(([, evs]) => has(evs, 'dev_server_failed'));
console.log('dev fail installs', ds.length, 'then preview', ds.filter(([, e]) => has(e, 'preview_ready')).length);
const ord = new Map();
for (const [, evs] of withInstall) {
  const seq = [];
  for (const r of evs) if (!['session_start', 'session_end', 'error_webview', 'edit', 'edit_reverted', 'element_selected'].includes(r.event) && seq.at(-1) !== r.event) seq.push(r.event);
  const k = seq.slice(0, 6).join('>');
  ord.set(k, (ord.get(k) ?? 0) + 1);
}
console.log([...ord].sort((a, b) => b[1] - a[1]).slice(0, 15));
console.log('install editors', JSON.stringify(by(rows.filter((r) => r.event === 'install'), (r) => r.editor)));
console.log('install day range', rows.filter((r) => r.event === 'install')[0].created_at, rows.filter((r) => r.event === 'install').at(-1).created_at);
