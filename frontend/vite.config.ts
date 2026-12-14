/// <reference types="vitest/config" />
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { createLogger, defineConfig } from 'vite'

if (process.env.VERCEL === '1' && !process.env.VITE_API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL must point to the deployed backend API.')
}

const logger = createLogger()
const logInfo = logger.info.bind(logger)
logger.info = (message, options) => {
  if (!message.includes('Network:')) {
    logInfo(message, options)
  }
}

export default defineConfig({
  customLogger: logger,
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
  server: {
    host: process.env.DOCKER_ENV === 'true' ? '0.0.0.0' : '127.0.0.1',
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
