import { ICON_PACKS } from './plugins';

export type PackFacts = {
  readonly size: string;
  readonly looks: string;
  readonly library: string;
  readonly licence: string;
};

export const PACK_FACTS: Readonly<Record<string, PackFacts>> = {
  'lucide-icons': {
    size: 'Over 2,000 icons',
    looks: 'One outline style, with size, stroke width and colour',
    library: 'lucide-react, lucide-svelte or lucide-vue-next when the project has one',
    licence: 'ISC'
  },
  'brand-logos': {
    size: 'Over 3,000 logos',
    looks: 'Official brand colour, or the text colour of the element',
    library: 'Always inline SVG with an accessible title',
    licence: 'CC0 (Simple Icons)'
  },
  'phosphor-icons': {
    size: 'Over 1,500 icons',
    looks: 'Six weights: thin, light, regular, bold, fill and duotone',
    library: '@phosphor-icons/react or @phosphor-icons/vue when the project has one',
    licence: 'MIT'
  },
  heroicons: {
    size: '324 icons',
    looks: 'Four styles: outline, solid, mini and micro',
    library: '@heroicons/react or @heroicons/vue when the project has one',
    licence: 'MIT'
  }
};

export const ICONS_COPY = {
  heading: 'icon and logo plugins',
  lead: 'Four plugins put an icon or a brand logo on the element you selected. They differ in what they hold and how the icon looks, not in how they work.',
  how: [
    'Select an element in your running app, open the plugin, search by name, pick a result and set its size and colour. Feega writes a small component with the SVG inline. When the project already depends on the matching icon library, it writes a component of that library instead.',
    'Nothing is added to package.json. The icons are downloaded from jsDelivr, with unpkg as a fallback, the first time they are shown, so the first use needs internet. Each insert is one undoable step you can review in Changes.',
    'The permissions are the same for all four: see which element you have selected, insert code into your project, and download files from cdn.jsdelivr.net and unpkg.com.'
  ],
  pick: [
    'Choose Lucide when you want one outline style with an adjustable stroke width. Choose Phosphor when the same icon should come in a lighter or heavier weight, or with a duotone fill. Choose Heroicons for a small, consistent set in outline, solid and two compact sizes. Choose Brand logos for company marks, in their own colour or in the text colour.',
    'Brand logos are trademarks of their owners, so the brand guidelines apply to how you use them. The three icon libraries are open source and credited to their authors, and Feega builds on them without being made or endorsed by them.'
  ]
} as const;
