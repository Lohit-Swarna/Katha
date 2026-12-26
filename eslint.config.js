import js from '@eslint/js'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import ts from 'typescript-eslint'

export default ts.config(
  { ignores: ['dist/**', '.ssr/**', 'site/**', 'coverage/**', 'test-results/**', 'playwright-report/**', '.cache/**'] },
  js.configs.recommended,
  ...ts.configs.strict,
  { languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
      // With noUncheckedIndexedAccess, index loops over arrays whose length was just checked need `!`.
      // See docs/decisions/0001-foundations.md.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  { files: ['**/*.tsx'], ...hooks.configs.flat.recommended },
)
