import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const deploymentBase = process.env.VERCEL
    ? '/'
    : mode === 'production'
      ? '/newregistrationportal/'
      : '/'

  const base = env.VITE_PUBLIC_BASE_PATH || deploymentBase
  const progressProxyPath = `${base.replace(/\/$/, '')}/_academy/student-progress`

  return {
    base,
    server: {
      port: 5174,
      strictPort: true,
      proxy: {
        [progressProxyPath]: {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
          rewrite: (path) => path.replace(progressProxyPath, '/api/student-progress'),
        },
      },
    },
    plugins: [react()],
  }
})
