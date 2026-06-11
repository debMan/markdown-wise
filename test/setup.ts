/**
 * Global setup for all vitest unit tests.
 * 'globals: true' in vitest.config.ts makes vi / describe / it / expect
 * available without importing them.
 */

import { vi } from 'vitest'

// Make vi available globally (already done by vitest globals, but explicit for clarity)
globalThis.vi = vi

// Reset all mocks between tests
beforeEach(() => {
  vi.clearAllMocks()
})
