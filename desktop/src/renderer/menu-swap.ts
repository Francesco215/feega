export type Swap = {
  capture: () => Promise<string | null>;
  mount: (url: string) => Promise<void>;
  unmount: () => void;
  setEditorHidden: (hidden: boolean) => Promise<void>;
};

export async function coverEditor(swap: Swap) {
  const url = await swap.capture();
  if (url) {
    await swap.mount(url);
  }
  await swap.setEditorHidden(true);
}

export async function revealEditor(swap: Swap) {
  await swap.setEditorHidden(false);
  swap.unmount();
}
