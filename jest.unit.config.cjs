/** @type {import('jest').Config} */
module.exports = {
  displayName: 'revhub-fe:unit',
  rootDir: '.',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  testMatch: ['<rootDir>/test/unit/**/*.spec.{ts,tsx}'],
  transform: {
    '^.+\\.(ts|tsx)$': '<rootDir>/jest.transformer.cjs',
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
    '\\.(css|less|scss|sass)$': '<rootDir>/test/__mocks__/styleMock.cjs',
  },
  collectCoverageFrom: [
    'src/utils/calc.ts',
    'src/utils/formatters.ts',
    'src/utils/vehicleSpecs.ts',
    'src/services/apiClient.ts',
    'src/services/staff/adminCustomers.ts',
    'src/services/staff/paginateAll.ts',
    'src/components/CustomerRouteGuard.tsx',
    'src/components/NotificationBell.tsx',
    'src/features/catalog/components/CompareDrawer.tsx',
    'src/features/catalog/components/MotorbikeCard.tsx',
    'src/features/chatbot/chatbotStatus.ts',
    'src/features/chatbot/xmlParser.ts',
  ],
  coverageDirectory: '<rootDir>/coverage/unit',
  coverageReporters: ['text', 'text-summary', 'lcov', 'html'],
  coverageThreshold: {
    global: {
      statements: 70,
      branches: 70,
      functions: 70,
      lines: 70,
    },
  },
  reporters: [
    'default',
    [
      'jest-html-reporters',
      {
        publicPath: './reports',
        filename: 'frontend-unit-report.html',
        pageTitle: 'RevHub Frontend - Unit Test Report',
        expand: true,
        openReport: false,
      },
    ],
  ],
};
