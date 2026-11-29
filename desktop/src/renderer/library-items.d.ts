declare module 'feega:library-items' {
  const items: { id: string; name: string; description: string; category: string; tier: string; collection: import('../../../packages/library/src/collections').Collection }[];
  export default items;
}
