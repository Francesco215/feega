export const HOME_TEXT = {
  'andreabuttarelli/andreabuttarelli.com': 'is a full-stack dev',
  'bradtraversy/react-crash-2024': 'Become a React Dev',
  'bradtraversy/vue-crash-2024': 'Become a Vue Dev',
  'sveltejs/realworld': 'A place to share your knowledge.',
  'withastro/blog-tutorial-demo': 'My awesome blog subtitle',
  'taunoha/nuxt3-boilerplate': 'Hello, World!'
};

export const homeShown = (repo, content) => {
  const expected = HOME_TEXT[repo];

  return expected === undefined ? null : Boolean(content?.includes(expected));
};
