import js from '@eslint/js';

const browserGlobals = {
  window: 'readonly',
  document: 'readonly',
  location: 'readonly',
  history: 'readonly',
  navigator: 'readonly',
  localStorage: 'readonly',
  sessionStorage: 'readonly',
  performance: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  requestAnimationFrame: 'readonly',
  cancelAnimationFrame: 'readonly',
  fetch: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  Blob: 'readonly',
  File: 'readonly',
  FileReader: 'readonly',
  Intl: 'readonly',
  MutationObserver: 'readonly',
  IntersectionObserver: 'readonly',
  getComputedStyle: 'readonly',
  confirm: 'readonly',
  alert: 'readonly',
  CustomEvent: 'readonly',
  Event: 'readonly',
  Node: 'readonly',
  HTMLElement: 'readonly',
  Element: 'readonly',
  Image: 'readonly',
  crypto: 'readonly',
  queueMicrotask: 'readonly',
  structuredClone: 'readonly',
  innerWidth: 'readonly',
  innerHeight: 'readonly',
  scrollY: 'readonly',
  PerformanceObserver: 'readonly',
  atob: 'readonly',
  btoa: 'readonly'
};

const nodeGlobals = {
  process: 'readonly',
  console: 'readonly',
  Buffer: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  fetch: 'readonly',
  Headers: 'readonly',
  Request: 'readonly',
  Response: 'readonly',
  FormData: 'readonly',
  AbortController: 'readonly',
  performance: 'readonly',
  crypto: 'readonly',
  queueMicrotask: 'readonly',
  structuredClone: 'readonly',
  TextEncoder: 'readonly',
  TextDecoder: 'readonly',
  atob: 'readonly',
  btoa: 'readonly'
};

const sharedRules = {
  'no-unused-vars': ['error', {argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none'}],
  'no-control-regex': 'off',
  'no-empty': ['error', {allowEmptyCatch: true}]
};

export default [
  {
    ignores: [
      'node_modules/',
      'dist/',
      'test-results/',
      'playwright-report/',
      'coverage/',
      'public/procesadores/',
      'public/tarjetas-graficas/',
      'public/placas-base/',
      'public/memoria-ram/',
      'public/almacenamiento/',
      'public/fuentes-de-alimentacion/',
      'public/cajas/',
      'public/disipadores/',
      'public/guias/',
      'public/comparativas/',
      'public/privacidad/'
    ]
  },
  {
    ...js.configs.recommended,
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module'
    },
    rules: {...js.configs.recommended.rules, ...sharedRules}
  },
  {
    files: ['public/**/*.js'],
    languageOptions: {globals: browserGlobals}
  },
  {
    files: ['scripts/**/*.{js,mjs}', 'lib/**/*.{js,mjs}', 'server.mjs', 'e2e/**/*.mjs', 'playwright.config.mjs', 'eslint.config.mjs'],
    languageOptions: {globals: nodeGlobals}
  },
  {
    // Los errores de este script se sanean a propósito para no filtrar el
    // token de TradeDoubler ni la URL secreta de Propelbon en los logs;
    // adjuntar el error original como `cause` volvería a exponerlos.
    files: ['scripts/tradedoubler-sync.mjs'],
    rules: {'preserve-caught-error': 'off'}
  },
  {
    files: ['cloudflare/**/*.js'],
    languageOptions: {globals: {...nodeGlobals, WebSocket: 'readonly'}}
  },
  {
    files: ['test/**/*.{js,mjs}', 'scripts/**/*.{js,mjs}', 'e2e/**/*.mjs'],
    languageOptions: {globals: {...nodeGlobals, ...browserGlobals}}
  }
];
