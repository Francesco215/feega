const HOST_RESET = ':host { all: initial; }\n';
const HOST_FRAME = '\n:host { position: fixed; inset: 0; z-index: 0; }\n';

const DOCUMENT_SELECTORS: [RegExp, string][] = [
  [/(?<![\w.#-])body\.([\w-]+)/g, ':host(.$1)'],
  [/:root(?![\w-])/g, ':host'],
  [/(?<![\w.#-])(html|body)(?![\w-])/g, ':host']
];

export function shadowCss(...sheets: string[]): string {
  const rewritten = sheets.map((sheet) => DOCUMENT_SELECTORS.reduce((css, [selector, host]) => css.replace(selector, host), sheet));

  return `${HOST_RESET}${rewritten.join('\n')}${HOST_FRAME}`;
}
