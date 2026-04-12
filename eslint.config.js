import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'scripts']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // Prevent importing write operations in source code
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '../scripts/lunchMoneyWrite',
              message: 'Write operations are not allowed in the application. Use LunchMoneyAPI (read-only) instead.',
            },
            {
              name: './scripts/lunchMoneyWrite',
              message: 'Write operations are not allowed in the application. Use LunchMoneyAPI (read-only) instead.',
            },
            {
              name: 'scripts/lunchMoneyWrite',
              message: 'Write operations are not allowed in the application. Use LunchMoneyAPI (read-only) instead.',
            },
          ],
          patterns: [
            {
              group: ['**/scripts/lunchMoneyWrite*'],
              message: 'Write operations are not allowed in the application. Use LunchMoneyAPI (read-only) instead.',
            },
          ],
        },
      ],
    },
  },
])
