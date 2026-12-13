const ext =
  typeof globalThis.browser !== 'undefined'
    ? globalThis.browser
    : globalThis.chrome;

function appendStyleToHead(style) {
  const h = document.head;
  if (h) h.append(style);
  else document.documentElement.append(style);
}

/** Keep in sync with scripts/background.js INSTALL_DEFAULT_HIDE_IDS */
const INSTALL_DEFAULT_HIDE_IDS = [
  'grok',
  'grokLauncher',
  'communities',
  'premium',
  'creatorsStudio',
  'business',
  'lists',
  'monetization',
  'ads',
  'jobs',
  'spaces',
  'drawer',
  'profileSummary',
  'postEnhancer',
  'postExplainer',
  'postsWithGrokTag',
  'premiumSubscribePromo',
  'todayNews'
];

const LOCATIONS = {
  SIDEBAR: 'sidebar',
  DROPDOWN: 'dropdown',
  GROK: 'grok'
};

const ROLES = {
  BANNER: 'banner',
  LINK: 'link',
  MENU: 'menu',
  NONE: null
};

function getHrefSelector(option) {
  const href = `a[href*="${option.selector}"]`;
  if (option.location === LOCATIONS.SIDEBAR) {
    return `nav > ${href}, [role="menu"] ${href}`;
  }
  return `[role="${option.role}"] ${href}`;
}

function getSelector(option) {
  if (option.cssSelector) return option.cssSelector;
  return option.location === LOCATIONS.GROK
    ? option.selector
    : getHrefSelector(option);
}

const GROK_TAG_CLASS = 'grok-be-gone--grok-tag';
const GROK_TAG_STYLE_ID = 'grok-be-gone-grok-tag-style';
const POST_SELECTOR = '[role="article"], article[data-testid="tweet"]';

/** Matches @grok as a mention (start/whitespace/paren before handle). */
const GROK_MENTION_RE = /(^|[\s(])@grok\b/i;

function isTimelinePost(element) {
  if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
  if (element.matches('article[data-testid="tweet"]')) return true;
  return (
    element.matches('[role="article"]') &&
    element.querySelector('article') !== null
  );
}

function articleMentionsGrok(article) {
  if (
    article.querySelector(
      'a[href="/grok" i], a[href="/Grok"], a[href*="://x.com/grok" i], a[href*="://twitter.com/grok" i]'
    )
  ) {
    return true;
  }
  const textBlocks = article.querySelectorAll('[data-testid="tweetText"]');
  if (textBlocks.length > 0) {
    for (const el of textBlocks) {
      if (GROK_MENTION_RE.test(el.textContent || '')) return true;
    }
    return false;
  }
  return GROK_MENTION_RE.test(article.textContent || '');
}

function scanArticlesForGrokTag() {
  document.querySelectorAll(POST_SELECTOR).forEach((article) => {
    if (!isTimelinePost(article)) return;
    if (articleMentionsGrok(article)) {
      article.classList.add(GROK_TAG_CLASS);
    } else {
      article.classList.remove(GROK_TAG_CLASS);
    }
  });
}

let domObserver = null;
let domObserverWatchesText = false;
let domFlushScheduled = false;
const pendingGrokTagArticles = new Set();
const pendingPremiumPromoRoots = new Set();
const pendingTodayNewsRoots = new Set();
let postsWithGrokTagActive = false;
let todayNewsActive = false;

function ensureGrokTagHideStyle() {
  if (document.getElementById(GROK_TAG_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = GROK_TAG_STYLE_ID;
  style.textContent = `
.${GROK_TAG_CLASS},
li:has(> .${GROK_TAG_CLASS}),
div[data-testid="cellInnerDiv"]:has(article.${GROK_TAG_CLASS}) {
  display: none !important;
}
`.trim();
  appendStyleToHead(style);
}

function removeGrokTagHideStyle() {
  document.getElementById(GROK_TAG_STYLE_ID)?.remove();
}

const PREMIUM_PROMO_CLASS = 'grok-be-gone--premium-promo';
const PREMIUM_PROMO_STYLE_ID = 'grok-be-gone-premium-promo-style';
const TODAY_NEWS_CLASS = 'grok-be-gone--today-news';
const TODAY_NEWS_STYLE_ID = 'grok-be-gone-today-news-style';

function isTodayNewsHeading(element) {
  if (!element.matches('h1, h2, h3, [role="heading"]')) return false;
  const label = (element.textContent || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[’‘]/g, "'");
  return label === "Today's News";
}

function rootForTodayNewsHeading(heading) {
  // Keep hiding scoped to the right-rail card so Explore's main column is
  // never hidden.
  const section = heading.closest('aside section');
  if (!section) return null;
  return section.querySelector('a[href*="/i/trending/"]') ? section : null;
}

function scanTodayNews() {
  document.querySelectorAll(`.${TODAY_NEWS_CLASS}`).forEach((node) => {
    node.classList.remove(TODAY_NEWS_CLASS);
  });
  document
    .querySelectorAll('aside h1, aside h2, aside h3, aside [role="heading"]')
    .forEach((heading) => {
      if (!isTodayNewsHeading(heading)) return;
      rootForTodayNewsHeading(heading)?.classList.add(TODAY_NEWS_CLASS);
    });
}

function rootForPremiumSignupLink(anchor) {
  const href = anchor.getAttribute('href') || anchor.href || '';
  if (!href.includes('premium_sign_up')) return null;
  if (anchor.closest('nav, header, [role="menu"], article')) return null;

  const asideSection = anchor.closest('aside section');
  if (asideSection) return asideSection;

  const labelledPromo = anchor.closest('[aria-label="Subscribe to Premium"]');
  if (labelledPromo) return labelledPromo;

  // Fallback for older right-rail layouts: stay strictly inside the sidebar
  // container so we can never match main content or document.body.
  const rail = anchor.closest(
    'aside, [data-testid="sidebarColumn"], [role="complementary"]'
  );
  if (!rail) return null;
  let el = anchor.parentElement;
  for (
    let depth = 0;
    depth < 12 && el && el !== rail && rail.contains(el);
    depth += 1, el = el.parentElement
  ) {
    if (el.tagName === 'SECTION' && el.textContent?.includes('Premium')) {
      return el;
    }
    if (el.textContent?.includes('Subscribe to Premium')) {
      const section = el.closest('section');
      return section && rail.contains(section) ? section : el;
    }
  }
  return null;
}

function scanPremiumPromos() {
  document.querySelectorAll(`.${PREMIUM_PROMO_CLASS}`).forEach((node) => {
    node.classList.remove(PREMIUM_PROMO_CLASS);
  });
  const promoRoots = new Set();
  const addRoot = (el) => {
    if (el?.nodeType === Node.ELEMENT_NODE) promoRoots.add(el);
  };
  document
    .querySelectorAll('[aria-label="Subscribe to Premium"]')
    .forEach((el) => addRoot(el));
  document.querySelectorAll('a[href*="premium_sign_up"]').forEach((a) => {
    const root = rootForPremiumSignupLink(a);
    if (root) addRoot(root);
  });
  promoRoots.forEach((el) => {
    el.classList.add(PREMIUM_PROMO_CLASS);
  });
}

let premiumPromoActive = false;

function ensurePremiumPromoHideStyle() {
  if (document.getElementById(PREMIUM_PROMO_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PREMIUM_PROMO_STYLE_ID;
  style.textContent = `
.${PREMIUM_PROMO_CLASS},
aside section:has(a[href*="/i/premium_sign_up"]),
[aria-label="Subscribe to Premium"] {
  display: none !important;
}
`.trim();
  appendStyleToHead(style);
}

function removePremiumPromoHideStyle() {
  document.getElementById(PREMIUM_PROMO_STYLE_ID)?.remove();
}

function ensureTodayNewsHideStyle() {
  if (document.getElementById(TODAY_NEWS_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = TODAY_NEWS_STYLE_ID;
  style.textContent = `
.${TODAY_NEWS_CLASS},
aside section:has(a[href*="/i/trending/"]) {
  display: none !important;
}
`.trim();
  appendStyleToHead(style);
}

function removeTodayNewsHideStyle() {
  document.getElementById(TODAY_NEWS_STYLE_ID)?.remove();
}

function nearestTweet(node) {
  const element =
    node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  const candidate = element?.closest(POST_SELECTOR) || null;
  return isTimelinePost(candidate) ? candidate : null;
}

function collectAddedArticles(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const article = nearestTweet(node);
  if (article) {
    pendingGrokTagArticles.add(article);
    return;
  }
  node.querySelectorAll(POST_SELECTOR).forEach((item) => {
    if (isTimelinePost(item)) pendingGrokTagArticles.add(item);
  });
}

function collectPremiumPromoRoots(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  if (node.closest('article, nav, header')) return;
  if (
    !node.closest(
      'aside, [data-testid="sidebarColumn"], [role="complementary"]'
    ) &&
    !node.querySelector(
      'aside, [data-testid="sidebarColumn"], [role="complementary"], [aria-label="Subscribe to Premium"]'
    )
  ) {
    return;
  }
  if (node.matches('[aria-label="Subscribe to Premium"]')) {
    pendingPremiumPromoRoots.add(node);
  }
  node
    .querySelectorAll('[aria-label="Subscribe to Premium"]')
    .forEach((item) => pendingPremiumPromoRoots.add(item));
  if (node.matches('a[href*="premium_sign_up"]')) {
    const root = rootForPremiumSignupLink(node);
    if (root) pendingPremiumPromoRoots.add(root);
  }
  node.querySelectorAll('a[href*="premium_sign_up"]').forEach((anchor) => {
    const root = rootForPremiumSignupLink(anchor);
    if (root) pendingPremiumPromoRoots.add(root);
  });
}

function collectTodayNewsRoots(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  if (node.closest('article, nav, header')) return;
  if (!node.closest('aside') && !node.querySelector('aside')) return;
  const headings = [];
  if (isTodayNewsHeading(node)) headings.push(node);
  node
    .querySelectorAll('h1, h2, h3, [role="heading"]')
    .forEach((heading) => headings.push(heading));
  headings.forEach((heading) => {
    const root = rootForTodayNewsHeading(heading);
    if (root) pendingTodayNewsRoots.add(root);
  });
}

function flushDomMutations() {
  domFlushScheduled = false;
  if (postsWithGrokTagActive) {
    for (const article of pendingGrokTagArticles) {
      if (!article.isConnected) continue;
      article.classList.toggle(GROK_TAG_CLASS, articleMentionsGrok(article));
    }
  }
  pendingGrokTagArticles.clear();
  if (premiumPromoActive) {
    for (const root of pendingPremiumPromoRoots) {
      if (root?.isConnected) root.classList.add(PREMIUM_PROMO_CLASS);
    }
  }
  pendingPremiumPromoRoots.clear();
  if (todayNewsActive) {
    for (const root of pendingTodayNewsRoots) {
      if (root?.isConnected) root.classList.add(TODAY_NEWS_CLASS);
    }
  }
  pendingTodayNewsRoots.clear();
}

function scheduleDomFlush() {
  if (domFlushScheduled) return;
  domFlushScheduled = true;
  requestAnimationFrame(flushDomMutations);
}

function reconcileDomObserver() {
  const needed =
    postsWithGrokTagActive || premiumPromoActive || todayNewsActive;
  if (!needed) {
    domObserver?.disconnect();
    domObserver = null;
    domObserverWatchesText = false;
    pendingGrokTagArticles.clear();
    pendingPremiumPromoRoots.clear();
    pendingTodayNewsRoots.clear();
    return;
  }
  if (domObserver && domObserverWatchesText === postsWithGrokTagActive) return;
  domObserver?.disconnect();
  domObserverWatchesText = postsWithGrokTagActive;

  domObserver = new MutationObserver((records) => {
    for (const record of records) {
      if (postsWithGrokTagActive) {
        const targetArticle = nearestTweet(record.target);
        if (targetArticle) pendingGrokTagArticles.add(targetArticle);
      }
      if (record.type !== 'childList') continue;
      for (const node of record.addedNodes) {
        if (postsWithGrokTagActive) collectAddedArticles(node);
        if (premiumPromoActive) collectPremiumPromoRoots(node);
        if (todayNewsActive) collectTodayNewsRoots(node);
      }
    }
    if (
      pendingGrokTagArticles.size ||
      pendingPremiumPromoRoots.size ||
      pendingTodayNewsRoots.size
    ) {
      scheduleDomFlush();
    }
  });
  domObserver.observe(document.documentElement, {
    childList: true,
    characterData: domObserverWatchesText,
    subtree: true
  });
}

function setPostsWithGrokTagEnabled(enabled) {
  if (postsWithGrokTagActive === enabled) return;
  postsWithGrokTagActive = enabled;
  if (enabled) {
    ensureGrokTagHideStyle();
    scanArticlesForGrokTag();
  } else {
    removeGrokTagHideStyle();
    document.querySelectorAll(`.${GROK_TAG_CLASS}`).forEach((el) => {
      el.classList.remove(GROK_TAG_CLASS);
    });
  }
  reconcileDomObserver();
}

function setPremiumPromoEnabled(enabled) {
  if (premiumPromoActive === enabled) return;
  premiumPromoActive = enabled;
  if (enabled) {
    ensurePremiumPromoHideStyle();
    scanPremiumPromos();
  } else {
    removePremiumPromoHideStyle();
    document.querySelectorAll(`.${PREMIUM_PROMO_CLASS}`).forEach((el) => {
      el.classList.remove(PREMIUM_PROMO_CLASS);
    });
  }
  reconcileDomObserver();
}

function setTodayNewsEnabled(enabled) {
  if (todayNewsActive === enabled) return;
  todayNewsActive = enabled;
  if (enabled) {
    ensureTodayNewsHideStyle();
    scanTodayNews();
  } else {
    removeTodayNewsHideStyle();
    document.querySelectorAll(`.${TODAY_NEWS_CLASS}`).forEach((el) => {
      el.classList.remove(TODAY_NEWS_CLASS);
    });
  }
  reconcileDomObserver();
}

const OPTIONS = {
  grok: {
    id: 'grok',
    label: 'Grok',
    selector: 'grok',
    cssSelector: [
      'nav > a[href*="/i/grok"]',
      'nav > a:has(svg[data-icon^="icon-logo-grok"])',
      '[role="menu"] a[href*="/i/grok"]',
      '[role="menu"] a:has(svg[data-icon^="icon-logo-grok"])'
    ].join(', '),
    hidden: true,
    role: ROLES.BANNER,
    location: LOCATIONS.SIDEBAR
  },
  grokLauncher: {
    id: 'grokLauncher',
    label: 'Grok launcher',
    selector: [
      'div[data-slot="xds-dock-window"]:has(> button[aria-label="Expand Grok"])',
      'div[data-slot="xds-dock-window"]:has(> button svg[data-icon="icon-logo-grok"])',
      'button[aria-label="Expand Grok"]'
    ].join(', '),
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  communities: {
    id: 'communities',
    label: 'Communities',
    selector: 'communities',
    cssSelector: [
      'nav > a[href$="/communities"]',
      'nav > a[href*="/i/communities"]',
      'nav > a:has(svg[data-icon^="icon-communities"])',
      '[role="menu"] a[href$="/communities"]',
      '[role="menu"] a[href*="/i/communities"]',
      '[role="menu"] a:has(svg[data-icon^="icon-communities"])'
    ].join(', '),
    hidden: true,
    role: ROLES.LINK,
    location: LOCATIONS.SIDEBAR
  },
  premium: {
    id: 'premium',
    label: 'Premium',
    selector: 'premium_sign_up',
    cssSelector: [
      'nav > a[href*="/i/premium_sign_up"]',
      'nav > a[data-testid="premium-signup-tab"]',
      'nav > a:has(svg[data-icon^="icon-verified-premium"])',
      '[role="menu"] a[href*="/i/premium_sign_up"]',
      '[role="menu"] a:has(svg[data-icon^="icon-verified-premium"])'
    ].join(', '),
    hidden: true,
    role: ROLES.BANNER,
    location: LOCATIONS.SIDEBAR
  },
  premiumSubscribePromo: {
    id: 'premiumSubscribePromo',
    label: 'Premium subscribe promo',
    selector: '',
    skipCss: true,
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  todayNews: {
    id: 'todayNews',
    label: "Today's News",
    selector: '',
    skipCss: true,
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  creatorsStudio: {
    id: 'creatorsStudio',
    label: 'Creators Studio',
    selector: 'creators/studio',
    cssSelector: [
      'nav > a[href*="creators/studio"]',
      'nav > a:has(svg[data-icon^="icon-rocket"])',
      '[role="menu"] a[href*="creators/studio"]',
      '[role="menu"] a:has(svg[data-icon^="icon-rocket"])'
    ].join(', '),
    hidden: true,
    role: ROLES.LINK,
    location: LOCATIONS.SIDEBAR
  },
  business: {
    id: 'business',
    label: 'Business',
    selector: 'premium-business',
    cssSelector: [
      'nav > a[href*="/i/premium-business"]',
      'nav > a[href*="/i/verified-orgs-signup"]',
      'nav > a:has(svg[data-icon^="icon-verified-business"])',
      '[role="menu"] a[href*="/i/premium-business"]',
      '[role="menu"] a[href*="/i/verified-orgs-signup"]',
      '[role="menu"] a:has(svg[data-icon^="icon-verified-business"])'
    ].join(', '),
    hidden: true,
    role: ROLES.LINK,
    location: LOCATIONS.SIDEBAR
  },
  lists: {
    id: 'lists',
    label: 'Lists',
    selector: 'lists',
    cssSelector: [
      'nav > a[href$="/lists"]',
      'nav > a[href*="/i/lists"]',
      'nav > a:has(svg[data-icon^="icon-lists"])',
      '[role="menu"] a[href$="/lists"]',
      '[role="menu"] a[href*="/i/lists"]',
      '[role="menu"] a:has(svg[data-icon^="icon-lists"])'
    ].join(', '),
    hidden: true,
    role: ROLES.MENU,
    location: LOCATIONS.DROPDOWN
  },
  monetization: {
    id: 'monetization',
    label: 'Monetization',
    selector: 'monetization',
    cssSelector: [
      'nav > a[href*="monetization"]',
      '[role="menu"] a[href*="monetization"]'
    ].join(', '),
    hidden: true,
    role: ROLES.MENU,
    location: LOCATIONS.DROPDOWN
  },
  ads: {
    id: 'ads',
    label: 'Ads',
    selector: 'ads',
    cssSelector: [
      'nav > a[href*="ads.x.com"]',
      'nav > a[href*="ads.twitter.com"]',
      'nav > a:has(svg[data-icon^="icon-promoted"])',
      '[role="menu"] a[href*="ads.x.com"]',
      '[role="menu"] a[href*="ads.twitter.com"]',
      '[role="menu"] a:has(svg[data-icon^="icon-promoted"])'
    ].join(', '),
    hidden: true,
    role: ROLES.MENU,
    location: LOCATIONS.DROPDOWN
  },
  jobs: {
    id: 'jobs',
    label: 'Jobs',
    selector: 'jobs',
    cssSelector: [
      'nav > a[href*="/jobs"]',
      '[role="menu"] a[href*="/jobs"]'
    ].join(', '),
    hidden: true,
    role: ROLES.MENU,
    location: LOCATIONS.DROPDOWN
  },
  spaces: {
    id: 'spaces',
    label: 'Spaces',
    selector: 'spaces',
    cssSelector: [
      'nav > a[href*="/i/spaces"]',
      'nav > a:has(svg[data-icon^="icon-spaces"])',
      '[role="menu"] a[href*="/i/spaces"]',
      '[role="menu"] a:has(svg[data-icon^="icon-spaces"])'
    ].join(', '),
    hidden: true,
    role: ROLES.MENU,
    location: LOCATIONS.DROPDOWN
  },
  drawer: {
    id: 'drawer',
    label: 'Drawer',
    selector: [
      'div[data-testid="GrokDrawer"]',
      'div[data-slot="xds-dock-window"]:has(> [role="region"][aria-label="Grok"])',
      'div[role="region"][aria-label="Grok"]'
    ].join(', '),
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  profileSummary: {
    id: 'profileSummary',
    label: 'Summary',
    selector: [
      '[data-base-ui-portal] button:has(svg[data-icon="icon-logo-grok"])',
      'button[data-slot="xds-button"][aria-label="Grok"]',
      'div.sticky button:has(svg[data-icon="icon-logo-grok"])',
      'div[data-testid="HoverCard"] > div > div > div:last-child:has(> button)'
    ].join(', '),
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  postEnhancer: {
    id: 'postEnhancer',
    label: 'Enhance',
    selector: [
      'div[data-truncated-item]:has(> button[aria-label="Generate image"])',
      'div[data-truncated-item]:has(> button svg[data-icon="icon-logo-grok"])',
      'button[data-slot="xds-button"][aria-label="Generate image"]',
      'div.flex:has(> button svg[data-icon="icon-photo"]) > button:has(svg[data-icon="icon-logo-grok"])',
      'div[role="tablist"] div[role="presentation"]:has(> button[data-testid="grokImgGen"])'
    ].join(', '),
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  postExplainer: {
    id: 'postExplainer',
    label: 'Explain',
    selector: [
      'article span:has(> button[aria-label="Explain this post"])',
      'article span:has(> button svg[data-icon="icon-logo-grok"])',
      'article button[aria-label="Explain this post"]',
      'article button:has(svg[data-icon="icon-logo-grok"])',
      'article span:has(> svg[data-icon="icon-logo-grok"])',
      'article div:has(> button[aria-label*="Grok"])'
    ].join(', '),
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  },
  postsWithGrokTag: {
    id: 'postsWithGrokTag',
    label: 'Posts with @grok',
    selector: '',
    skipCss: true,
    hidden: true,
    role: ROLES.NONE,
    location: LOCATIONS.GROK
  }
};

const BOOTSTRAP_STYLE_ID = 'grok-be-gone-bootstrap-style';
const MAIN_STYLE_ID = 'grok-be-gone-main-css';
const SESSION_PREFS_KEY = 'grok-be-gone:prefs-v1';

function buildCssFromPrefs(prefs) {
  const lines = [];
  for (const key of Object.keys(OPTIONS)) {
    const opt = OPTIONS[key];
    if (opt.skipCss) continue;
    if (prefs[key] === true) {
      lines.push(`${getSelector(opt)} { display: none !important; }`);
    }
  }
  return lines.join('\n');
}

function resolvePrefs(raw) {
  const out = {};
  for (const key of Object.keys(OPTIONS)) {
    if (raw && Object.prototype.hasOwnProperty.call(raw, key)) {
      out[key] = !!raw[key];
    } else {
      out[key] = INSTALL_DEFAULT_HIDE_IDS.includes(key);
    }
  }
  return out;
}

function snapshotPrefs() {
  const o = {};
  for (const k of Object.keys(OPTIONS)) {
    if (k === 'postsWithGrokTag') {
      o[k] = postsWithGrokTagActive;
    } else if (k === 'premiumSubscribePromo') {
      o[k] = premiumPromoActive;
    } else if (k === 'todayNews') {
      o[k] = todayNewsActive;
    } else {
      o[k] = OPTIONS[k].hidden;
    }
  }
  return o;
}

function persistPrefsSnapshot() {
  const snap = snapshotPrefs();
  try {
    sessionStorage.setItem(SESSION_PREFS_KEY, JSON.stringify(snap));
  } catch {
    /* sessionStorage may be unavailable */
  }
}

function applyMainCssFromTargetItems(targetItems) {
  document.getElementById(BOOTSTRAP_STYLE_ID)?.remove();
  const css = targetItems
    .filter((t) => !t.skipCss && t.hidden)
    .map((t) => `${getSelector(t)} { display: none !important; }`)
    .join('\n');
  let el = document.getElementById(MAIN_STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = MAIN_STYLE_ID;
    appendStyleToHead(el);
  }
  el.textContent = css;
}

function applyFullCssFromOptions() {
  applyMainCssFromTargetItems(Object.values(OPTIONS).filter((o) => !o.skipCss));
}

function runEarlyBootstrap() {
  let raw = null;
  try {
    raw = JSON.parse(sessionStorage.getItem(SESSION_PREFS_KEY) || 'null');
  } catch {
    raw = null;
  }
  const prefs = resolvePrefs(raw && typeof raw === 'object' ? raw : null);

  const style = document.createElement('style');
  style.id = BOOTSTRAP_STYLE_ID;
  style.textContent = buildCssFromPrefs(prefs);
  appendStyleToHead(style);

  queueMicrotask(() => {
    if (prefs.postsWithGrokTag) {
      setPostsWithGrokTagEnabled(true);
    }
    if (prefs.premiumSubscribePromo) {
      setPremiumPromoEnabled(true);
    }
    if (prefs.todayNews) {
      setTodayNewsEnabled(true);
    }
  });
}

function applyOptionsFromSync(data) {
  if (!data) return;
  const prefs = resolvePrefs(data);
  Object.keys(OPTIONS).forEach((key) => {
    OPTIONS[key].hidden = prefs[key];
  });
  applyFullCssFromOptions();
  setPostsWithGrokTagEnabled(prefs.postsWithGrokTag);
  setPremiumPromoEnabled(prefs.premiumSubscribePromo);
  setTodayNewsEnabled(prefs.todayNews);
  persistPrefsSnapshot();
}

runEarlyBootstrap();

void Promise.all([
  ext.storage.sync.get(null),
  ext.storage.local.get('prefsCache')
]).then(([syncData, localWrap]) => {
  const syncKeys = syncData
    ? Object.keys(syncData).filter((k) => OPTIONS[k])
    : [];
  const data = syncKeys.length > 0 ? syncData : localWrap?.prefsCache || {};
  applyOptionsFromSync(data);
});

ext.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync') return;
  const patch = {};
  for (const [key, change] of Object.entries(changes)) {
    if (OPTIONS[key]) patch[key] = change.newValue;
  }
  if (Object.keys(patch).length === 0) return;
  Object.entries(patch).forEach(([key, value]) => {
    OPTIONS[key].hidden = value === true;
  });
  if (Object.keys(patch).some((key) => !OPTIONS[key].skipCss)) {
    applyFullCssFromOptions();
  }
  if (Object.hasOwn(patch, 'postsWithGrokTag')) {
    setPostsWithGrokTagEnabled(patch.postsWithGrokTag === true);
  }
  if (Object.hasOwn(patch, 'premiumSubscribePromo')) {
    setPremiumPromoEnabled(patch.premiumSubscribePromo === true);
  }
  if (Object.hasOwn(patch, 'todayNews')) {
    setTodayNewsEnabled(patch.todayNews === true);
  }
  persistPrefsSnapshot();
});
