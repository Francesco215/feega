let shell: ShadowRoot | null = null;

export function mountShell(host: HTMLElement, css: string, markup: string): ShadowRoot {
  shell = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  const body = document.createElement('template');
  body.innerHTML = markup;
  shell.append(style, body.content);

  return shell;
}

export function shellRoot(): ShadowRoot {
  if (!shell) {
    throw new Error('the Cloud shell is not mounted');
  }

  return shell;
}

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => shellRoot().getElementById(id) as T;

export const shellHost = () => shellRoot().host as HTMLElement;

export const clickedIn = (event: Event) => event.composedPath()[0] as HTMLElement;
