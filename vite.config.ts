import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    include: ['{src,api,scripts}/**/*.test.ts', '{src,api,scripts}/**/*.test.tsx'],
  },
});
