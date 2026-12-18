/** @type {import('jest').Config} */
module.exports = {
  displayName: 'revhub-fe:integration',
  rootDir: '.',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  testMatch: ['<rootDir>/test/integration/**/*.integration.spec.{ts,tsx}'],
  transform: {
    '^.+\\.(ts|tsx)$': '<rootDir>/jest.transformer.cjs',
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
    '\\.(css|less|scss|sass)$': '<rootDir>/test/__mocks__/styleMock.cjs',
  },
  reporters: [
    'default',
    [
      'jest-html-reporters',
      {
        publicPath: './reports',
        filename: 'frontend-integration-report.html',
        pageTitle: 'RevHub Frontend - Integration Test Report',
        expand: true,
        openReport: false,
      },
    ],
  ],
};
