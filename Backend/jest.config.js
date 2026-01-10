require('dotenv').config({ path: '.env.test' });

/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json', 'mjs'],
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.ts'],

  forceExit: true,
  maxWorkers: 1,
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        isolatedModules: true,
      },
    }],
    // Transformă și fișierele .js și .mjs din node_modules
    '^.+\\.(js|mjs)$': ['ts-jest', {
      tsconfig: {
        allowJs: true,
      },
    }],
  },
  
  // Permite transformarea uuid
  transformIgnorePatterns: [
    'node_modules/(?!uuid)',
  ],
};