module.exports = {
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      testMatch: ['**/tests/unit/**/*.test.js', '**/tests/*.unit.test.js'],
    },
    {
      displayName: 'integration',
      testEnvironment: 'node',
      testMatch: ['**/tests/**/*.test.js'],
      testPathIgnorePatterns: ['/node_modules/', '/tests/unit/', '\\.unit\\.test\\.js$'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
    },
  ],
  verbose: true,
  forceExit: true,
  clearMocks: true,
};
