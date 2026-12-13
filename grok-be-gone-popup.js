const ext =
  typeof globalThis.browser !== 'undefined'
    ? globalThis.browser
    : globalThis.chrome;

const SIDEBAR_MASTER_ID = 'sidebar-master';

function isHidden(store, id) {
  return store[id] ?? true;
}

function showStorageError() {
  const status = document.querySelector('#save-status');
  if (status) {
    status.hidden = false;
    status.textContent = 'Could not access settings. Please try again.';
  }
}

async function savePreferences(patch) {
  try {
    await ext.storage.sync.set(patch);
    const status = document.querySelector('#save-status');
    if (status) {
      status.hidden = true;
      status.textContent = '';
    }
    return true;
  } catch {
    showStorageError();
    return false;
  }
}

/** Sidebar & overflow menu — only inside fine-tune disclosure. */
const SIDEBAR_OPTIONS = [
  { id: 'grok', label: 'Grok' },
  { id: 'communities', label: 'Communities' },
  { id: 'premium', label: 'Premium' },
  { id: 'creatorsStudio', label: 'Creators Studio' },
  { id: 'business', label: 'Business' },
  { id: 'lists', label: 'Lists' },
  { id: 'monetization', label: 'Monetization' },
  { id: 'ads', label: 'Ads' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'spaces', label: 'Spaces' },
  { id: 'todayNews', label: "Today's News", logoId: 'news' }
];

const GROK_UI_BUNDLE_IDS = [
  'grokLauncher',
  'drawer',
  'profileSummary',
  'postEnhancer',
  'postExplainer'
];

const GROK_SECTION_ROWS = [
  {
    kind: 'storage',
    id: 'postsWithGrokTag',
    label: 'Hide @grok mentions',
    sub: 'Remove timeline posts that tag or mention Grok.',
    logoId: 'at-grok-mention'
  },
  {
    kind: 'bundle',
    inputId: 'grok-ui-bundle',
    label: 'Hide Grok in the app',
    sub: 'Floating button, drawer, profile summaries, Enhance / Explain on posts.'
  },
  {
    kind: 'storage',
    id: 'premiumSubscribePromo',
    label: 'Hide Premium subscribe promo',
    sub: 'Sidebar card pushing X Premium signup.',
    logoId: 'premium'
  }
];

function grokBundleChecked(store) {
  return GROK_UI_BUNDLE_IDS.every((id) => isHidden(store, id));
}

async function setGrokBundle(checked) {
  const patch = Object.fromEntries(
    GROK_UI_BUNDLE_IDS.map((id) => [id, checked])
  );
  return savePreferences(patch);
}

function getSidebarMasterInput() {
  return document.getElementById(SIDEBAR_MASTER_ID);
}

function syncSidebarMasterFromInputs() {
  const master = getSidebarMasterInput();
  if (!master) return;
  const states = SIDEBAR_OPTIONS.map(
    (o) => document.getElementById(o.id)?.checked === true
  );
  const count = states.filter(Boolean).length;
  const allOn = count === SIDEBAR_OPTIONS.length;
  const noneOn = count === 0;
  master.indeterminate = !allOn && !noneOn;
  master.checked = allOn;
}

async function setAllSidebar(checked) {
  const patch = Object.fromEntries(SIDEBAR_OPTIONS.map((o) => [o.id, checked]));
  if (!(await savePreferences(patch))) return false;
  SIDEBAR_OPTIONS.forEach((o) => {
    const input = document.getElementById(o.id);
    if (input) input.checked = checked;
  });
  const master = getSidebarMasterInput();
  if (master) {
    master.indeterminate = false;
    master.checked = checked;
  }
  return true;
}

function attachRowHandlers(li, input, label) {
  input.addEventListener('click', (event) => {
    event.stopPropagation();
  });
  label.addEventListener('click', (event) => {
    event.stopPropagation();
  });
  li.addEventListener('click', () => {
    input.checked = !input.checked;
    input.dispatchEvent(new Event('change'));
  });
}

function buildSidebarRow(item, storeState, onIndividualChange) {
  const li = document.createElement('li');
  const img = document.createElement('img');
  img.src = `./assets/sidebar-logos/${item.logoId ?? item.id}-logo.svg`;
  img.alt = '';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = isHidden(storeState, item.id);
  input.id = item.id;
  const label = document.createElement('label');
  label.htmlFor = item.id;
  label.textContent = item.label;
  li.append(img, input, label);

  input.addEventListener('change', async () => {
    if (!(await savePreferences({ [item.id]: input.checked }))) {
      input.checked = !input.checked;
      onIndividualChange();
      return;
    }
    onIndividualChange();
  });
  attachRowHandlers(li, input, label);
  return li;
}

function buildSidebarMasterRow(storeState) {
  const li = document.createElement('li');
  li.classList.add('checklist__row--stack');
  const img = document.createElement('img');
  img.src = './assets/sidebar-logos/lists-logo.svg';
  img.alt = '';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = SIDEBAR_MASTER_ID;
  input.checked = SIDEBAR_OPTIONS.every((o) => isHidden(storeState, o.id));
  const count = SIDEBAR_OPTIONS.filter((o) =>
    isHidden(storeState, o.id)
  ).length;
  input.indeterminate = count > 0 && count < SIDEBAR_OPTIONS.length;
  const label = document.createElement('label');
  label.htmlFor = SIDEBAR_MASTER_ID;
  const title = document.createElement('span');
  title.className = 'stack-row__title';
  title.textContent = 'Hide sidebar clutter';
  label.append(title);
  li.append(img, input, label);
  input.addEventListener('change', () => {
    const wantOn = input.checked;
    input.indeterminate = false;
    void setAllSidebar(wantOn).then((saved) => {
      if (!saved) syncSidebarMasterFromInputs();
    });
  });
  attachRowHandlers(li, input, label);
  return li;
}

function buildGrokSectionRow(row, storeState) {
  const li = document.createElement('li');
  li.classList.add('checklist__row--stack');

  if (row.kind === 'bundle') {
    const img = document.createElement('img');
    img.src = './assets/sidebar-logos/grok-logo.svg';
    img.alt = '';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = grokBundleChecked(storeState);
    input.id = row.inputId;
    const label = document.createElement('label');
    label.htmlFor = row.inputId;
    const title = document.createElement('span');
    title.className = 'stack-row__title';
    title.textContent = row.label;
    label.append(title);
    if (row.sub) {
      const sub = document.createElement('span');
      sub.className = 'stack-row__sub';
      sub.textContent = row.sub;
      label.append(sub);
    }
    li.append(img, input, label);
    input.addEventListener('change', async () => {
      if (!(await setGrokBundle(input.checked))) input.checked = !input.checked;
    });
    attachRowHandlers(li, input, label);
    return li;
  }

  const logoBase = row.logoId ?? row.id;
  const img = document.createElement('img');
  img.src = `./assets/sidebar-logos/${logoBase}-logo.svg`;
  img.alt = '';
  if (logoBase === 'at-grok-mention') {
    img.classList.add('checklist__icon--mention-at');
  }
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = isHidden(storeState, row.id);
  input.id = row.id;
  const label = document.createElement('label');
  label.htmlFor = row.id;
  const title = document.createElement('span');
  title.className = 'stack-row__title';
  title.textContent = row.label;
  label.append(title);
  if (row.sub) {
    const sub = document.createElement('span');
    sub.className = 'stack-row__sub';
    sub.textContent = row.sub;
    label.append(sub);
  }
  li.append(img, input, label);
  input.addEventListener('change', async () => {
    if (!(await savePreferences({ [row.id]: input.checked }))) {
      input.checked = !input.checked;
    }
  });
  attachRowHandlers(li, input, label);
  return li;
}

async function main() {
  const sidebarMasterList = document.querySelector('#sidebar-master-list');
  const sidebarChecklist = document.querySelector(
    '#grok-gone-sidebar-checklist'
  );
  const grokChecklist = document.querySelector('#grok-gone-grok-checklist');
  let storeState = {};
  try {
    storeState = await ext.storage.sync.get();
  } catch {
    showStorageError();
  }

  const onSidebarIndividualChange = () => syncSidebarMasterFromInputs();

  sidebarMasterList.append(buildSidebarMasterRow(storeState));

  SIDEBAR_OPTIONS.forEach((item) => {
    sidebarChecklist.append(
      buildSidebarRow(item, storeState, onSidebarIndividualChange)
    );
  });

  GROK_SECTION_ROWS.forEach((row) => {
    grokChecklist.append(buildGrokSectionRow(row, storeState));
  });

  syncSidebarMasterFromInputs();

  ext.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    let sidebarTouched = false;
    let bundleTouched = false;
    for (const [key, change] of Object.entries(changes)) {
      const val = change.newValue ?? true;
      storeState[key] = val;
      if (GROK_UI_BUNDLE_IDS.includes(key)) {
        bundleTouched = true;
      } else {
        const input = document.getElementById(key);
        if (input && input.type === 'checkbox') {
          input.checked = !!val;
          if (SIDEBAR_OPTIONS.some((o) => o.id === key)) {
            sidebarTouched = true;
          }
        }
      }
    }
    if (bundleTouched) {
      const bundleInput = document.getElementById('grok-ui-bundle');
      if (bundleInput) bundleInput.checked = grokBundleChecked(storeState);
    }
    if (sidebarTouched) syncSidebarMasterFromInputs();
  });
}

main();
