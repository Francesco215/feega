export const SHELL_MARKUP = `
<section id="project" hidden>
  <iframe id="editor" title="Feega editor"></iframe>
</section>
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
