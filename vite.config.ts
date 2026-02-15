import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'
import removeConsole from 'vite-plugin-remove-console'
// import { visualizer } from 'rollup-plugin-visualizer' // Uncomment to analyze bundle
import pkg from './package.json'

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    removeConsole({ includes: ['log', 'warn', 'error', 'info', 'debug'] }), // Removes ALL console.* in production build
    // visualizer({ open: true, filename: 'bundle-stats.html' }), // Bundle analyzer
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
          // Core React - always needed
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          // Firebase SDK - always needed for auth
          'vendor-firebase': [
            'firebase/app',
            'firebase/auth',
            'firebase/firestore',
            'firebase/storage',
            'firebase/functions',
            'firebase/messaging',
          ],
          // State management - used across app
          'vendor-data': ['@tanstack/react-query', 'zustand'],
          // UI utilities - used across app
          'vendor-ui': ['lucide-react', 'framer-motion', 'react-hot-toast'],
          // LAZY LOADED - only when charts are displayed
          'vendor-charts': ['chart.js', 'react-chartjs-2'],
          // LAZY LOADED - only when calendar is used
          'vendor-calendar': ['react-big-calendar'],
          // LAZY LOADED - date utils needed by calendar
          'vendor-date': ['date-fns'],
          // LAZY LOADED - each export library separate for better code splitting
          'vendor-excel': ['exceljs'],
          'vendor-pdf': ['jspdf', 'jspdf-autotable'],
          'vendor-csv': ['papaparse'],
          // LAZY LOADED - QR scanning
          'vendor-qr': ['qrcode', 'qr-scanner'],
        },
      },
    },
  },
})
