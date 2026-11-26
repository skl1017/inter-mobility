import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { createLogger, defineConfig } from 'vite'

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
