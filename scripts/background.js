const ext =
  typeof globalThis.browser !== 'undefined'
    ? globalThis.browser
    : globalThis.chrome;

/** Keep in sync with hide-option ids in scripts/content.js OPTIONS */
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

ext.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') {
    const patch = Object.fromEntries(
      INSTALL_DEFAULT_HIDE_IDS.map((id) => [id, true])
    );
    void ext.storage.sync.set(patch);
    return;
  }
  if (reason === 'update') {
    // Add newly introduced preferences for existing users without replacing
    // any choice they have already made for the other controls.
    const addedDefaults = ['grokLauncher', 'todayNews'];
    void ext.storage.sync.get(addedDefaults).then((prefs) => {
      const patch = {};
      for (const key of addedDefaults) {
        if (!Object.prototype.hasOwnProperty.call(prefs, key)) {
          patch[key] = true;
        }
      }
      if (Object.keys(patch).length > 0) {
        void ext.storage.sync.set(patch);
      }
    });
  }
});

ext.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync') return;
  if (
    !Object.keys(changes).some((key) => INSTALL_DEFAULT_HIDE_IDS.includes(key))
  ) {
    return;
  }
  void ext.storage.sync
    .get(null)
    .then((prefs) => ext.storage.local.set({ prefsCache: prefs }));
});
