export enum Framing {
  Full = 'full',
  Focus = 'focus',
  Single = 'single'
}

export type Frame = { mode: Framing; target?: string; open?: string; width?: number; knobs?: Record<string, string> };

export const FRAMINGS: Record<string, Frame> = {
  'avatar-group': { mode: Framing.Single, target: '.stack' },
  'badge-set': { mode: Framing.Single, target: '.fl-badge' },
  breadcrumbs: { mode: Framing.Focus, target: 'ol > li' },
  card: { mode: Framing.Focus, target: '.fl-card > .link' },
  'dropdown-menu': { mode: Framing.Focus, target: 'summary, .menu', open: 'details' },
  'glass-button': { mode: Framing.Focus, target: '.glass' },
  'form-inputs': { mode: Framing.Single, target: '.fl-field', width: 280 },
  modal: { mode: Framing.Focus, target: 'dialog', open: 'dialog' },
  pagination: { mode: Framing.Focus, target: '.fl-pagination > *' },
  'progress-skeleton': { mode: Framing.Single, target: '.bars > label', width: 280 },
  toast: { mode: Framing.Single, target: '.toast' },
  tabs: { mode: Framing.Focus, target: '.fl-tabs', width: 420 },
  'ascii-pride': { mode: Framing.Full },
  'glitch-window': { mode: Framing.Focus, target: '.gk-win' },
  'retro-window': { mode: Framing.Focus, target: '.rd-window' },
  'retro-form-controls': { mode: Framing.Focus, target: '.rd-window' },
  'retro-alert-dialog': { mode: Framing.Focus, target: '.rd-window', knobs: { 'data-dim': 'off' } },
  'retro-tabs-progress-status': { mode: Framing.Focus, target: '.rd-window' },
  'retro-menu-bar': { mode: Framing.Focus, target: '.rd-window' }
};

export const framingOf = (id: string): Frame => FRAMINGS[id] ?? { mode: Framing.Full };
