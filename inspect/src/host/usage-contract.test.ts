import { describe, expect, it } from 'vitest';
import { handleUsage, type UsageRow } from '../../../src/lib/server/telemetry/usage';
import { UsageKind } from './usage';

const event = (kind: UsageKind) => ({
  event: kind,
  install_id: '3f1c9a52-5b0e-4c1d-9a54-0d2f6f1e7a10',
  session_id: '7d9e1c40-2b6a-4f43-8a2e-5c1b9d0e4f77',
  ext_version: '0.2.9',
  editor: 'vscode',
  os: 'darwin',
  arch: 'arm64',
  device: 'desktop'
});

describe('telemetry contract with the server', () => {
  it('the server accepts every event kind the editor sends', async () => {
    const rows: UsageRow[] = [];
    const kinds = Object.values(UsageKind);

    for (const kind of kinds) {
      const body = JSON.stringify({ events: [event(kind)] });
      await handleUsage(new Request('https://oh.feega.app/api/v1/telemetry', { method: 'POST', body }), `contract-${kind}`, async (batch) => void rows.push(...batch));
    }

    expect(rows.map((r) => r.event)).toEqual(kinds);
  });
});
