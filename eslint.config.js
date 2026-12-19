// One ESLint config (flat config, ESLint 9) for the whole repo: React frontend, Node backend,
// scripts and root config files. Run with `npm run lint`.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  {
    // ESLint does not read .gitignore, so build output is listed here.
    ignores: ['**/dist/', '**/node_modules/', '.claude/', 'backend/drizzle/', 'backend/logs/'],
  },

  js.configs.recommended,
  tseslint.configs.recommended,

  // Frontend: React in the browser.
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    ...react.configs.flat.recommended,
    ...react.configs.flat['jsx-runtime'],
    languageOptions: {
      ...react.configs.flat.recommended.languageOptions,
      globals: globals.browser,
    },
    plugins: {
      react,
      'react-hooks': reactHooks,
    },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      // TypeScript already checks props.
      'react/prop-types': 'off',
    },
    settings: {
      react: { version: 'detect' },
    },
  },

  // Backend, scripts and config files: Node.
  {
    files: [
      'backend/**/*.ts',
      'scripts/**/*.mjs',
      '.agents/skills/*/scripts/**/*.mjs',
      '*.{js,ts}',
      'frontend/*.{js,ts}',
    ],
    languageOptions: {
      globals: globals.node,
    },
  },

  // Allow unused arguments and variables that start with an underscore (e.g. Express's `_request`).
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },

  // Last: turn off rules that would fight Prettier.
  prettier
);
