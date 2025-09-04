module.exports = {
  projects: [
    {
      displayName: 'frontend',
      preset: 'ts-jest',
      testEnvironment: 'jsdom',
      setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
        '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
        '\\.(jpg|jpeg|png|gif|eot|otf|webp|svg|ttf|woff|woff2|mp4|webm|wav|mp3|m4a|aac|oga)$':
          '<rootDir>/src/test/__mocks__/fileMock.js',
      },
      testMatch: [
        '<rootDir>/src/**/__tests__/**/*.{ts,tsx,js}',
        '<rootDir>/src/**/*.{test,spec}.{ts,tsx,js}',
      ],
      collectCoverageFrom: [
        'src/**/*.{ts,tsx}',
        '!src/**/*.d.ts',
        '!src/**/*.stories.{ts,tsx}',
        '!src/test/**/*',
        '!src/main.tsx',
        '!src/vite-env.d.ts',
      ],
      coverageDirectory: 'coverage/frontend',
    },
    {
      displayName: 'backend',
      preset: 'ts-jest',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/backend/src/**/*.test.ts'],
      coverageDirectory: 'coverage/backend',
    },
  ],
};