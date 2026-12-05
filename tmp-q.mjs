import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';

const db = createClient(process.env.PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const rows = [];
for (let p = 0; p < 300; p++) {
  const { data, error } = await db.from('usage_events').select('*').order('created_at').range(p * 1000, p * 1000 + 999);
  if (error) {
    console.log(error);
    break;
  }
  rows.push(...data);
  if (data.length < 1000) break;
}
fs.writeFileSync(process.argv[2], JSON.stringify(rows));
const by = (f) => {
  const m = {};
  for (const r of rows) {
    const k = f(r);
    m[k] = (m[k] || 0) + 1;
  }
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};
console.log(rows.length, Object.keys(rows[0]).join(','));
console.log('events', JSON.stringify(by((r) => r.event)));
console.log('editor', JSON.stringify(by((r) => r.editor)));
console.log('error_class', JSON.stringify(by((r) => r.error_class)));
console.log('os', JSON.stringify(by((r) => r.os).slice(0, 8)));
console.log('fw', JSON.stringify(by((r) => r.framework).slice(0, 12)));
console.log('ci', JSON.stringify(by((r) => r.ci)));
console.log('ver', JSON.stringify(by((r) => r.ext_version).slice(0, 10)));
console.log(JSON.stringify(rows.find((r) => r.event === 'dev_server_failed')));
console.log(JSON.stringify(rows.find((r) => r.event === 'error_webview')));
