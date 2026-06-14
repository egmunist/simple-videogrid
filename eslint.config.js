const js      = require('@eslint/js');
const globals = require('globals');

module.exports = [
    // Node.js files (server + scripts)
    {
        files: ['server.js', 'scripts/**/*.js'],
        ...js.configs.recommended,
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'commonjs',
            globals: { ...globals.node },
        },
        rules: {
            'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
            'no-console': 'off',
            'eqeqeq': ['error', 'always'],
            'no-var': 'error',
        },
    },
    // Browser ES modules
    {
        files: ['js/**/*.js'],
        ...js.configs.recommended,
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {
                ...globals.browser,
                lucide:   'readonly',
                Sortable: 'readonly',
            },
        },
        rules: {
            'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
            'no-console': ['warn', { allow: ['warn', 'error'] }],
            'eqeqeq': ['error', 'always'],
            'no-var': 'error',
        },
    },
    {
        ignores: ['node_modules/', '.DS_Store'],
    },
];
