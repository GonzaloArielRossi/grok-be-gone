const js = require('@eslint/js');
const globals = require('globals');

const prettier = require('eslint-plugin-prettier');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = [
  js.configs.recommended,
  eslintPluginPrettierRecommended,
  {
    plugins: {
      prettier
    },
    rules: {
      'prettier/prettier': ['error'],
      'no-var': ['error'],
      'no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_'
        }
      ]
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.webextensions,
        ...globals.es2021,
        ...globals.serviceworker
      }
    }
  },
  {
    files: [
      'scripts/sync-manifest-firefox.js',
      'scripts/build-firefox.js',
      'scripts/release-chrome.js',
      'scripts/release-firefox.js',
      'scripts/release-all.js',
      'scripts/validate-manifests.js'
    ],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        ...globals.node
      }
    }
  },
  {
    ignores: [
      'eslint.config.js',
      'firefox/**/*',
      'releases/**/*',
      '**/node_modules/**/*'
    ]
  }
];
