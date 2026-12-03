export const NOTES: Readonly<Record<string, readonly string[]>> = {
  navbar: [
    'The default top bar: brand on the left, five links (product, pricing, docs, blog, changelog), then a log in link and a primary button. It carries a details-based menu for small screens, so it needs no script.',
    'Use it for a marketing site with a handful of sections. Pick Centered when the logo should lead, and Mega when one link needs a panel of its own.'
  ],
  'navbar-app': [
    'Made for the screen behind the login, not for a marketing page. It holds a workspace switcher, a search field with a ⌘K hint, a notifications button with an unread dot, a help button and an avatar.',
    'Under 640 pixels the workspace button, the help button and the shortcut hint hide, which leaves the logo, the search field, notifications and the avatar. Pair it with the sidebar layout or the data table.'
  ],
  'navbar-centered': [
    'The same parts as the default bar in a different order: links on the left, the logo in the middle, a log in link and an ink-coloured button on the right. It lists four links, against five in Navbar.',
    'Small screens get a details menu, like the default. Use it when the brand mark carries the page, as for a studio or a product with a strong logo.'
  ],
  'navbar-mega': [
    'One link, product, opens a panel instead of going somewhere: four tiles with an icon, a title and a line each, and a feature card that announces a new version, all in a details element that works without JavaScript.',
    'Pricing, docs and blog sit beside it, then a get started button. On narrow screens the links wrap onto their own row and the panel drops to one column, so use it when the product has several areas worth naming up front.'
  ],
  'navbar-minimal': [
    'Only the logo and one button with an arrow. There is no navigation, which is the point: on a campaign or signup page every extra link is a way to leave.',
    'Pair it with a single hero and one call to action.'
  ],
  'cta-band': [
    'A full-width accent band with a headline, one line of support and two buttons: a primary get started free and a quieter talk to us.',
    'It works as the closing block above the footer, and it is the loudest of the three. Cta minimal is the quiet end, and Cta split puts the message and the buttons side by side.'
  ],
  'cta-minimal': [
    'The quietest closing block: a single line, ready when you are, and an arrow, with the whole row acting as one link. Hairlines mark it off from the content instead of a coloured field.',
    'Use it when the page has already made its case and a banner would be too much.'
  ],
  'cta-split': [
    'The headline sits on the left. On the right, a line of reassurance (free while you try it, no card, no call) leads into two buttons: an ink get started and a ghost talk to us.',
    'It sits on an accent field. The split keeps the buttons next to the promise, so pick it when the reassurance matters as much as the headline.'
  ],
  'hero-bento': [
    'Instead of one headline over empty space, the hero is a grid of tiles: the headline with start free and see examples, a metric tile, an art tile showing a selected div.card, a customer quote and a link to a launch post.',
    'The metric and the quote are placeholders and marked as such. Use it when you have proof to show next to the promise.'
  ],
  'hero-centered': [
    'The standard opening: a small new pill that links to an announcement, a centred title, a lead of one or two sentences, a primary and an outline button, and three short reassurances (free to start, no card needed, cancel anytime) over a dotted field.',
    'It is the one to start from. The other heroes each swap the centre for something: Split for a window mockup, Product for a screenshot, Code for a terminal.'
  ],
  'hero-code': [
    'Written for developer tools: eyebrow, headline, lead and two buttons (read the docs, view on GitHub) beside a terminal card that shows an npx init command, the lines it prints and a dev server starting.',
    'Replace the commands with your real install steps. The terminal is drawn in markup, so there is no image to export.'
  ],
  'hero-media': [
    'A headline and a short line with a button on top, then a wide 16:9 frame below it with a play button and a 01:30 time label. The frame is a placeholder: put a video or a poster image in it.',
    'The copy asks for a video under a minute and a half with captions on, so the page is ready for a short demo rather than a long talk.'
  ],
  'hero-minimal': [
    'One very large lowercase line, with its last words emphasised, and a single link below. There is no image and no second button.',
    'Use it when the message is short and the page should stay calm. It asks the least of the reader and leaves the next section to do the explaining.'
  ],
  'hero-product': [
    'A centred eyebrow, headline and lead with two buttons, then a browser-framed mockup of an app: a sidebar, three cards and a bar chart, all drawn in markup.',
    'The mockup is a placeholder, so swap it for a real screenshot before publishing. Use it when seeing the interface is the pitch.'
  ],
  'hero-split': [
    'Copy on the left, a window mockup on the right, stacked on small screens. The copy side carries an eyebrow, headline, lead, two buttons and three stats (setup, uptime, plan) beneath them.',
    'The window shows a page with a selected h1.title tag, the way Feega shows a selection. The stats are placeholder figures: replace them with your own or delete the list.'
  ],
  footer: [
    'The full footer: a brand blurb with a status line, three link columns (product, company, resources), a large wordmark and a legal row with the copyright, privacy, terms and cookies.',
    'It holds the most of the four footers, so use it on a site with enough pages to fill the columns.'
  ],
  'footer-minimal': [
    'One row: the copyright, four links (privacy, terms, docs, contact) and a status dot reading all systems normal. The row wraps on phones.',
    'Choose it for a small site or an app, where a full footer would have little to hold.'
  ],
  'footer-newsletter': [
    'The signup comes first: the brand, a labelled email field with a subscribe button and a note promising one email a month. Three link columns sit beside it, and the legal row goes underneath.',
    'The field is a real form with a required email input, so connect its action before you ship.'
  ],
  'footer-wordmark': [
    'Links sit at the top in two lists, site pages and social profiles, next to an email address. The brand name is set edge to edge below them, and the legal line comes last.',
    'There are no link columns. Use it when the brand name should be the last thing a visitor sees.'
  ]
};
