// eslint.config.mjs — ESLint v9 flat config. `npm run lint` = eslint . --max-warnings 0 && prettier --check .
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const BANNED = [
  {
    selector: 'ClassDeclaration, ClassExpression',
    message: 'No classes: state = discriminated union, behaviour = functions.',
  },
  { selector: 'TSEnumDeclaration', message: 'No enums: use a string-literal union.' },
  { selector: 'ForInStatement', message: 'No for…in: iterate Object.entries().' },
  { selector: 'LabeledStatement', message: 'No labels.' },
];

const GUARDRAILS = {
  complexity: ['error', 8],
  'max-depth': ['error', 3],
  'max-lines': ['error', { max: 250, skipBlankLines: false, skipComments: false }],
  'max-lines-per-function': ['error', { max: 45, skipBlankLines: true, skipComments: true, IIFEs: true }],
  'max-params': ['error', 4],
  'max-nested-callbacks': ['error', 3],
  'no-nested-ternary': 'error',
  'no-else-return': ['error', { allowElseIf: false }],
  'no-param-reassign': 'error',
  'no-console': ['error', { allow: ['warn', 'error'] }],
  'no-restricted-syntax': ['error', ...BANNED],
  eqeqeq: ['error', 'always'],
  'prefer-const': 'error',
  'object-shorthand': 'error',
};

const STRICT_TS = {
  '@typescript-eslint/no-explicit-any': ['error', { fixToUnknown: true, ignoreRestArgs: false }],
  '@typescript-eslint/no-unsafe-argument': 'error',
  '@typescript-eslint/no-unsafe-assignment': 'error',
  '@typescript-eslint/no-unsafe-call': 'error',
  '@typescript-eslint/no-unsafe-member-access': 'error',
  '@typescript-eslint/no-unsafe-return': 'error',
  '@typescript-eslint/switch-exhaustiveness-check': [
    'error',
    {
      allowDefaultCaseForExhaustiveSwitch: false,
      requireDefaultForNonUnion: true,
      considerDefaultExhaustiveForUnions: false,
    },
  ],
  '@typescript-eslint/consistent-type-imports': [
    'error',
    { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
  ],
  '@typescript-eslint/consistent-type-exports': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
  '@typescript-eslint/explicit-module-boundary-types': 'error',
  '@typescript-eslint/strict-boolean-expressions': [
    'error',
    {
      allowString: false,
      allowNumber: false,
      allowNullableObject: true,
      allowNullableBoolean: false,
      allowNullableString: false,
      allowNullableNumber: false,
      allowNullableEnum: false,
      allowAny: false,
    },
  ],
  '@typescript-eslint/restrict-template-expressions': [
    'error',
    {
      allowNumber: true,
      allowAny: false,
      allowBoolean: false,
      allowNullish: false,
      allowRegExp: false,
      allowNever: false,
      allowArray: false,
    },
  ],
  '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true, 'ts-check': false },
  ],
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  '@typescript-eslint/no-shadow': 'error',
};

const layer = (group, message) => ({ 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] });

export default defineConfig(
  {
    ignores: [
      'dist*/**',
      'android/**',
      'ios/**',
      'coverage/**',
      'qa-artifacts/**',
      'playwright-report/**',
      'test-results/**',
      'art-src/**',
      'public/**',
    ],
  },
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { ...GUARDRAILS, ...STRICT_TS },
  },
  { files: ['**/*.d.ts'], rules: { '@typescript-eslint/consistent-type-definitions': 'off' } },
  { files: ['src/**/*.ts'], rules: { 'no-restricted-globals': ['error', 'process', 'require'] } },
  {
    files: ['src/core/**/*.ts', 'src/content/**/*.ts'],
    rules: {
      ...layer(
        ['../view/*', '../platform/*', '../main'],
        'core/ and content/ are pure: import only core/ and content/.',
      ),
      'no-param-reassign': ['error', { props: true }],
      'no-restricted-globals': [
        'error',
        'process',
        'require',
        'window',
        'document',
        'navigator',
        'localStorage',
        'performance',
        'requestAnimationFrame',
        'setTimeout',
        'setInterval',
        'fetch',
        'Image',
        'Audio',
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Seeded RNG only (core/daily.ts).' },
        { object: 'Date', property: 'now', message: 'Time enters core only via tick(dt).' },
      ],
      'no-restricted-syntax': [
        'error',
        ...BANNED,
        { selector: "NewExpression[callee.name='Date']", message: 'No Date in core: pass the UTC day in the action.' },
      ],
    },
  },
  {
    files: ['src/view/**/*.ts'],
    rules: layer(['../platform/*', '../main'], 'view/ renders state; only main.ts wires platform/.'),
  },
  {
    files: ['src/platform/**/*.ts'],
    rules: layer(['../view/*', '../core/model', '../main'], 'platform/ is I/O only.'),
  },
  {
    files: ['**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
    rules: GUARDRAILS,
  },
);
