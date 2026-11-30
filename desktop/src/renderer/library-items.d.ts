declare module 'feega:library-items' {
  const library: {
    items: { id: string; name: string; description: string; category: string; tier: string; collection: import('../../../packages/library/src/collections').Collection }[];
    pages: import('../../../packages/library/src/page-model').PageShape[];
  };
  export default library;
}
