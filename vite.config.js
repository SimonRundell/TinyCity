import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

/** Tunable runtime settings read from the project's .config.json at build time. */
const configPath = path.resolve(__dirname, '.config.json');
const gameConfig = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  : {
      startingCash: 5000,
      gridStart: 24,
      gridMax: 48,
      ticksPerGameDay: 120,
      autosaveSeconds: 30,
      debug: false,
    };

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.PORT) || 5173,
  },
  define: {
    __GAME_CONFIG__: JSON.stringify(gameConfig),
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
  },
});
