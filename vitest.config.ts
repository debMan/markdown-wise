import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    include: ['test/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/extension.ts'], // extension entry point needs vscode integration tests
      reporter: ['text', 'lcov'],
    },
  },
  resolve: {
    alias: {
      // Redirect 'vscode' imports to our hand-rolled mock
      vscode: path.resolve(__dirname, 'test/__mocks__/vscode.ts'),
    },
  },
})
