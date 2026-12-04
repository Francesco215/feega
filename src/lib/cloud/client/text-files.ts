export type Bytes = Record<string, Uint8Array>;

const SNIFFED_BYTES = 8000;
const NUL = 0;

export const isText = (contents: Uint8Array) => !contents.subarray(0, SNIFFED_BYTES).includes(NUL);

export const onlyText = (files: Bytes): Bytes => Object.fromEntries(Object.entries(files).filter(([, contents]) => isText(contents)));

export const detached = (files: Bytes): Bytes => Object.fromEntries(Object.entries(files).map(([path, contents]) => [path, contents.slice()]));
