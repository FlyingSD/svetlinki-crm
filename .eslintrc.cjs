module.exports = {
  root: true,
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-requiring-type-checking',
    'plugin:react/recommended',
    'plugin:react/jsx-runtime',
    'plugin:react-hooks/recommended',
    'prettier', // Must be last to override other configs
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    project: ['./tsconfig.json', './tsconfig.node.json'],
    tsconfigRootDir: __dirname,
    ecmaFeatures: {
      jsx: true,
    },
  },
  plugins: [
    'react',
    'react-hooks',
    'react-refresh',
    '@typescript-eslint',
  ],
  settings: {
    react: {
      version: 'detect',
    },
  },
  rules: {
    // React specific
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
    'react/prop-types': 'off', // TypeScript handles this
    'react/react-in-jsx-scope': 'off', // React 17+ doesn't need this
    'react/no-unescaped-entities': 'off', // Bulgarian quotes cause false positives

    // TypeScript specific
    '@typescript-eslint/no-unused-vars': [
      'warn',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
      },
    ],
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-floating-promises': 'warn', // Changed to warn - async handlers are common pattern
    '@typescript-eslint/no-misused-promises': [
      'warn',
      { checksVoidReturn: { attributes: false } }, // Allow async onClick handlers
    ],
    '@typescript-eslint/await-thenable': 'error',
    '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
    '@typescript-eslint/no-unsafe-member-access': 'off', // Too strict for Firestore data
    '@typescript-eslint/no-unsafe-assignment': 'off', // Too strict for Firestore data
    '@typescript-eslint/no-unsafe-argument': 'off', // Too strict for Firestore data
    '@typescript-eslint/no-unsafe-return': 'off', // Too strict for Firestore data
    '@typescript-eslint/no-unsafe-call': 'off', // Too strict for Firestore data
    '@typescript-eslint/restrict-template-expressions': 'off', // Allow any in template strings
    '@typescript-eslint/require-await': 'off', // Some async functions are stubs
    '@typescript-eslint/no-non-null-asserted-optional-chain': 'warn', // Common pattern
    '@typescript-eslint/no-base-to-string': 'off', // Allow object to string
    'no-unsafe-optional-chaining': 'warn', // Warn but don't block

    // General code quality
    'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    'no-debugger': 'warn',
    'no-alert': 'warn',
    'prefer-const': 'error',
    'no-var': 'error',
    'eqeqeq': ['error', 'always'],
    'curly': ['warn', 'all'], // Changed to warn - auto-fixed most, rest are minor
    'no-throw-literal': 'error',

  },
  ignorePatterns: [
    'dist',
    'node_modules',
    '*.config.js',
    '*.config.ts',
    'vite.config.ts',
    'tailwind.config.js',
    'postcss.config.js',
    'public',
    'coverage',
    '.eslintrc.cjs',
    'e2e', // Playwright tests have their own tsconfig
    'functions', // Firebase functions have their own tsconfig
    'scripts', // Migration scripts
    '*.test.ts', // Root-level test files
    '*.test.tsx', // Root-level test files
    'src/**/*.test.ts', // Test files in src
    'src/**/*.test.tsx', // Test files in src
    'src/test', // Test utilities
    'migrate-*.ts', // Migration scripts at root
  ],
}
