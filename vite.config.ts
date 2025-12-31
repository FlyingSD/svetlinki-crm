import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'
import removeConsole from 'vite-plugin-remove-console'
// import { visualizer } from 'rollup-plugin-visualizer' // Uncomment to analyze bundle

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    removeConsole(), // Removes console.* in production build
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
          'vendor-charts': ['chart.js', 'react-chartjs-2'],
          'vendor-date': ['date-fns', 'react-big-calendar'],
          'vendor-ui': ['lucide-react', 'framer-motion', 'react-hot-toast'],
          'vendor-export': ['exceljs', 'jspdf', 'jspdf-autotable', 'papaparse'],
          'vendor-qr': ['qrcode', 'qr-scanner'],
        },
      },
    },
  },
})
