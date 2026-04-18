import js from '@eslint/js';
import globals from 'globals';
import { config as tseslintConfig, configs as tseslintConfigs } from 'typescript-eslint';

export default tseslintConfig(
  js.configs.recommended,
  ...tseslintConfigs.recommended,
  ...tseslintConfigs.recommendedTypeChecked,
  {
    ignores: ['dist/**'],
  },
  {
    files: ['**/*.mjs'],
    extends: [tseslintConfigs.disableTypeChecked],
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
    }
  }
);
