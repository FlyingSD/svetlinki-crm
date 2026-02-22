import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'
import fs from 'fs'
import removeConsole from 'vite-plugin-remove-console'
// import { visualizer } from 'rollup-plugin-visualizer' // Uncomment to analyze bundle
import pkg from './package.json'

/**
 * Vite plugin: Generate sw.js from template with Firebase config injected
 * Replaces hardcoded Firebase config in public/sw.js with env variables
 */
function generateServiceWorker(env: Record<string, string>): Plugin {
  const replacements: Record<string, string> = {
    __FIREBASE_API_KEY__: env.VITE_FIREBASE_API_KEY || '',
    __FIREBASE_AUTH_DOMAIN__: env.VITE_FIREBASE_AUTH_DOMAIN || '',
    __FIREBASE_PROJECT_ID__: env.VITE_FIREBASE_PROJECT_ID || '',
    __FIREBASE_STORAGE_BUCKET__: env.VITE_FIREBASE_STORAGE_BUCKET || '',
    __FIREBASE_MESSAGING_SENDER_ID__: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    __FIREBASE_APP_ID__: env.VITE_FIREBASE_APP_ID || '',
  }

  function processTemplate(): string {
    const templatePath = path.resolve(__dirname, 'src/sw-template.js')
    let content = fs.readFileSync(templatePath, 'utf-8')
    for (const [placeholder, value] of Object.entries(replacements)) {
      content = content.replace(new RegExp(placeholder, 'g'), value)
    }
    return content
  }

  return {
    name: 'generate-service-worker',
    // Dev server: serve generated sw.js via middleware
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/sw.js') {
          res.setHeader('Content-Type', 'application/javascript')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(processTemplate())
          return
        }
        next()
      })
    },
    // Production build: write generated sw.js to dist
    writeBundle(options) {
      const outDir = options.dir || path.resolve(__dirname, 'dist')
      fs.writeFileSync(path.join(outDir, 'sw.js'), processTemplate())
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      react(),
      removeConsole({ includes: ['log', 'warn', 'error', 'info', 'debug'] }),
      generateServiceWorker(env),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      open: true,
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-firebase': [
              'firebase/app',
              'firebase/auth',
              'firebase/firestore',
              'firebase/storage',
              'firebase/functions',
              'firebase/messaging',
            ],
            'vendor-data': ['@tanstack/react-query', 'zustand'],
            'vendor-ui': ['lucide-react', 'framer-motion', 'react-hot-toast'],
            'vendor-charts': ['chart.js', 'react-chartjs-2'],
            'vendor-calendar': ['react-big-calendar'],
            'vendor-date': ['date-fns'],
            'vendor-excel': ['exceljs'],
            'vendor-pdf': ['jspdf', 'jspdf-autotable'],
            'vendor-csv': ['papaparse'],
            'vendor-qr': ['qrcode', 'qr-scanner'],
          },
        },
      },
    },
  }
})
