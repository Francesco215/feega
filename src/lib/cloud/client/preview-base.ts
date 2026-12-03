import { PREVIEW_BASE, PreviewBase } from '../../../../packages/dev-run/src/preview-base';
import { planFile, runPlan, textsWanted } from '../../../../packages/dev-run/src/run-plan';
import { PrefixKept, type Files } from './sveltekit';

const NOT_LISTENING = { host: '127.0.0.1', port: 0 };

function factsOf(files: Files) {
  const paths = Object.keys(files).filter(planFile);
  const texts = Object.fromEntries(textsWanted(paths).map((path) => [path, new TextDecoder().decode(files[path])]));

  return { files: paths, texts };
}

export function prefixOf(files: Files) {
  const plan = runPlan(factsOf(files), null, NOT_LISTENING);

  return plan.ok && PREVIEW_BASE[plan.framework] !== PreviewBase.None ? PrefixKept.Yes : PrefixKept.No;
}
