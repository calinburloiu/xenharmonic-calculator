import { join } from 'node:path';
import js from '@eslint/js';
import { defineConfig, globalIgnores, includeIgnoreFile } from 'eslint/config';
import licenseHeader from 'eslint-plugin-license-header';
import { configs as litConfigs } from 'eslint-plugin-lit';
import { configs as wcConfigs } from 'eslint-plugin-wc';
import tseslint from 'typescript-eslint';

const LICENSE_HEADER = [
  '/*',
  ' * Copyright 2026 Calin-Andrei Burloiu',
  ' *',
  ' *    Licensed under the Apache License, Version 2.0 (the "License");',
  ' *    you may not use this file except in compliance with the License.',
  ' *    You may obtain a copy of the License at',
  ' *',
  ' *        http://www.apache.org/licenses/LICENSE-2.0',
  ' *',
  ' *    Unless required by applicable law or agreed to in writing, software',
  ' *    distributed under the License is distributed on an "AS IS" BASIS,',
  ' *    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.',
  ' *    See the License for the specific language governing permissions and',
  ' *    limitations under the License.',
  ' */',
];

/**
 * The layers of docs/architecture/README.md: which import specifiers are forbidden in each folder of `src/`.
 * A folder name may also end the specifier, because `'../ui'` resolves to the `index.ts` in it.
 * `no-restricted-imports` doesn't see `import()`, neither as an expression nor as a type, so a second rule covers it.
 */
function layer(folder, forbiddenImports, forbiddenSyntax) {
  const message = `Not allowed in the layer "${folder}": see docs/architecture/README.md#layers`;
  return {
    files: [`src/${folder}/**/*.ts`],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: forbiddenImports.map((regex) => ({ regex, message })) }],
      'no-restricted-syntax': ['error', ...forbiddenSyntax.map((selector) => ({ selector, message }))],
    },
  };
}

const ANY_DYNAMIC_IMPORT = ['ImportExpression', 'TSImportType'];

export default defineConfig(
  includeIgnoreFile(join(import.meta.dirname, '.gitignore')),
  globalIgnores(['data/', 'ios/']),
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
  {
    files: ['{src,dev,tests}/**/*.ts'],
    extends: [litConfigs['flat/recommended'], wcConfigs['flat/recommended']],
  },
  {
    files: ['{src,scripts,tests,dev}/**/*.ts'],
    plugins: { 'license-header': licenseHeader },
    rules: { 'license-header/header': ['error', LICENSE_HEADER] },
  },
  layer('core', ['^[^.]', '/(ui|platform|app|dev|tests)(/|$)'], ANY_DYNAMIC_IMPORT),
  layer('platform', ['/(ui|app|dev|tests)(/|$)'], ANY_DYNAMIC_IMPORT),
  layer('ui', ['^@capacitor/', '/(app|dev|tests)(/|$)', '/platform(/(?!ports\\.ts$)|$)'], ANY_DYNAMIC_IMPORT),
  // The only layer that may use `import()`, but not to reach what must stay out of the build
  layer(
    'app',
    ['/(dev|tests)(/|$)'],
    [
      'ImportExpression:not([source.type="Literal"])',
      'ImportExpression[source.value=/\\u002F(dev|tests)(\\u002F|$)/]',
      'TSImportType[source.value=/\\u002F(dev|tests)(\\u002F|$)/]',
    ],
  ),
);
