export const SHELL_MARKUP = `
<header id="bar" class="tab-bar"></header>
<main id="main"></main>
<section id="project" hidden>
  <iframe id="editor" title="Feega editor"></iframe>
</section>
<div id="project-tools" class="project-tools" hidden>
  <span id="people"></span>
  <span id="editing"></span>
  <span id="refused" hidden></span>
  <a id="join" class="pill primary small" hidden>sign in</a>
  <a id="pr" target="_blank" rel="noopener" hidden></a>
  <button id="local" class="pill outline small" disabled>use with local agent</button>
  <button id="export" class="pill outline small" disabled>download patch</button>
  <button id="pull" class="pill primary small" disabled hidden>open pull request</button>
</div>
<div hidden>
  <span id="phase"></span>
  <pre id="log"></pre>
</div>
<dialog id="connect" class="connect">
  <p>Run in a terminal on your computer, then ask your coding agent:</p>
  <pre id="command"></pre>
  <p id="computer">waiting for your computer…</p>
  <form method="dialog"><button id="copy" class="pill outline small" type="button">copy</button> <button class="pill primary small">close</button></form>
</dialog>
`;
