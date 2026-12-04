import { CLOUD_API } from './api-paths';
import { byId, clickedIn, shellHost, shellRoot } from './root';
import { Layout, layoutOf } from './phone';
import { el, pill } from '../../../../desktop/src/renderer/dom';
import { SignIn, type Account, type Refusal } from './account';
import { ACCESS_EVENT, BootView, bootViewOf, OPENING_EVENT, PHASE_EVENT } from './boot-view';
import { mark } from './brand';
import { DASHBOARD_PATH } from '$lib/settings/paths';

type Cloud = { account?: Account };

const DOCS_URL = 'https://docs.feega.app';
const GIVE_ACCESS = 'Give Feega access to your repos';

const cloud = () => (window as unknown as { feegaCloud: Cloud }).feegaCloud;
const bar = byId('bar');
const project = byId('project');
const tools = byId('project-tools');

let repo = '';
let phase = '';
let refused: Refusal | null = null;
let menuOpen = false;
let toolsOpen = false;

const account = (): Account => cloud().account ?? { signIn: SignIn.Unavailable };
const signedIn = () => account().signIn === SignIn.SignedIn;
const view = () => bootViewOf(phase);
const inProject = () => view() === BootView.Ready;
const shortName = (name: string) => name.split('/').pop() ?? name;
const link = (url: string) => () => window.open(url, '_blank', 'noopener');
const signIn = () => window.location.assign(CLOUD_API.signIn);

const avatarOf = () => {
  const { avatar, login } = account();
  if (signedIn() && avatar) {
    const image = el('img', { class: 'avatar' }) as HTMLImageElement;
    image.src = avatar;
    image.alt = '';
    return image;
  }

  return el('span', { class: `avatar${signedIn() ? '' : ' guest'}`, text: (login ?? 'guest')[0] });
};

const menuRow = (label: string, on: () => void, hint = '') => el('button', { class: 'row', on }, el('span', { text: label }), el('span', { class: 'hint', text: hint }));

async function signOut() {
  await fetch(CLOUD_API.signOut, { method: 'POST' });
  window.location.reload();
}

const accountMenu = () => {
  const label = signedIn() ? (account().login ?? '') : 'github not connected';
  const who = el('div', { class: 'who' }, avatarOf(), el('span', { class: 'label', text: label }));
  const session = signedIn() ? [el('div', { class: 'divider' }), menuRow('disconnect github', signOut)] : [];
  const connect = signedIn() || account().signIn === SignIn.Unavailable ? [] : [el('button', { class: 'pill primary small signin', text: 'connect github', on: signIn })];

  return el('div', { class: 'menu' }, who, ...connect, menuRow('docs', link(DOCS_URL), '↗'), ...session);
};

const accountChip = () => el('button', { class: 'chip', on: () => ((menuOpen = !menuOpen), renderBar()) }, avatarOf(), el('span', { text: signedIn() ? (account().login ?? '') : 'github' }));

const tabChip = () => [el('button', { class: 'tab on' }, el('span', { class: 'dot ready' }), el('span', { class: 'name', text: shortName(repo) }))];

const toolsToggle = () => [el('button', { class: `tools-toggle${toolsOpen ? ' on' : ''}`, text: '⋯', title: 'project actions', on: () => ((toolsOpen = !toolsOpen), renderBar()) })];

const fitLayout = () => shellHost().classList.toggle('phone', layoutOf(window.innerWidth) === Layout.Phone);

function renderBar() {
  project.hidden = !inProject();
  tools.hidden = !inProject();
  if (!inProject()) {
    bar.replaceChildren();
    shellRoot().append(tools);
    return;
  }

  const home = el('button', { class: 'home', html: mark(), title: 'projects', on: () => window.location.assign(DASHBOARD_PATH) });
  tools.classList.toggle('open', toolsOpen);
  bar.replaceChildren(home, ...tabChip(), el('span', { class: 'grow' }), ...toolsToggle(), tools, accountChip());
  shellRoot().querySelector('.menu')?.remove();
  if (menuOpen) {
    shellRoot().append(accountMenu());
  }
}

const renderRefusal = () => {
  shellRoot().querySelector('.update-notice')?.remove();
  if (!refused || !inProject()) {
    return;
  }

  const notice = refused;
  const later = () => {
    refused = null;
    renderRefusal();
  };
  shellRoot().append(el('div', { class: 'update-notice', role: 'status' }, el('div', { class: 'copy' }, el('div', { class: 'title', text: GIVE_ACCESS }), el('div', { class: 'body', text: notice.error })), el('div', { class: 'actions' }, pill('give access', 'primary small', link(notice.installUrl)), pill('later', 'outline small', later))));
};

window.addEventListener(OPENING_EVENT, (event) => {
  repo = (event as CustomEvent<{ repo: string }>).detail.repo;
  refused = null;
});

window.addEventListener(ACCESS_EVENT, (event) => {
  refused = (event as CustomEvent<Refusal>).detail;
  renderRefusal();
});

window.addEventListener(PHASE_EVENT, (event) => {
  phase = (event as CustomEvent<string>).detail;
  renderBar();
  renderRefusal();
});

document.addEventListener('click', (event) => {
  const target = clickedIn(event);
  if (menuOpen && !target.closest('.menu') && !target.closest('.chip')) {
    menuOpen = false;
    renderBar();
  }
  if (toolsOpen && !target.closest('.project-tools') && !target.closest('.tools-toggle')) {
    toolsOpen = false;
    renderBar();
  }
});

window.addEventListener('resize', fitLayout);
fitLayout();
