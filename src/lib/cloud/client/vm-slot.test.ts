import { describe, expect, it, vi } from 'vitest';
import { vmSlot } from './vm-slot';

const fakeVm = (id: number) => ({ id, teardown: vi.fn() });

function counting() {
  let n = 0;
  return vi.fn(async () => fakeVm(++n));
}

describe('vmSlot', () => {
  it('a second open never gets the VM of the first', async () => {
    const slot = vmSlot(counting());

    const a = await slot.take();
    const b = await slot.take();

    expect(b).not.toBe(a);
  });

  it('two concurrent opens never share one VM', async () => {
    const slot = vmSlot(counting());

    const [a, b] = await Promise.all([slot.take(), slot.take()]);

    expect(b).not.toBe(a);
  });

  it('the next open tears down the VM of the previous one', async () => {
    const slot = vmSlot(counting());

    const a = await slot.take();
    await slot.take();

    expect(a.teardown).toHaveBeenCalledOnce();
  });

  it('the first open takes the VM booted at page load', async () => {
    const boot = counting();
    const slot = vmSlot(boot);

    slot.warm();
    await slot.take();

    expect(boot).toHaveBeenCalledOnce();
  });

  it('discarding tears down the spare and the open VM', async () => {
    const slot = vmSlot(counting());

    const open = await slot.take();
    slot.warm();
    const spare = await slot.take();
    slot.warm();
    await slot.discard();

    expect(open.teardown).toHaveBeenCalled();
    expect(spare.teardown).toHaveBeenCalled();
  });

  it('boots a fresh VM after a discard', async () => {
    const boot = counting();
    const slot = vmSlot(boot);

    await slot.take();
    await slot.discard();
    await slot.take();

    expect(boot).toHaveBeenCalledTimes(2);
  });

  it('warming while a VM is open boots no second one', async () => {
    const boot = counting();
    const slot = vmSlot(boot);

    await slot.take();
    slot.warm();

    expect(boot).toHaveBeenCalledOnce();
  });
});
