import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    // Las pruebas e2e juegan batallas completas contra el motor de simulación.
    testTimeout: 60000,
    hookTimeout: 60000,
  },
});
