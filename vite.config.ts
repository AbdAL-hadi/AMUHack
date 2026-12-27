import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'QUDSPATH_')
  return {
    server: {
      proxy: {
        '/api': { target:env.QUDSPATH_API_PROXY_TARGET || 'http://127.0.0.1:3001', ws:true },
      },
    },
  }
})
