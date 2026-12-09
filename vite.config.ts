import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Three independent apps ship from this repo:
//   index.html           -> Digilex Financial Control Center
//   jnt-vip/index.html   -> J&T VIP Reconciliation
//   warehouse/index.html -> Warehouse & Inventory Control
// Each has its own IndexedDB database. They share components and parsing
// utilities at build time and nothing at runtime.
// The build stamp exists because of a real failure mode, not for tidiness.
// Every figure in these apps is compiled INTO the bundle, so a browser holding
// a cached bundle shows stale numbers that no amount of reloading repairs —
// the database tops itself up correctly, the code it tops up from is old. The
// owner could not tell the two apart and spent days reading a dashboard they
// believed was current. Stamping the build into the page makes that visible at
// a glance instead of guessable.
const BUILD_STAMP = new Date().toISOString()

export default defineConfig({
  define: { __BUILD_STAMP__: JSON.stringify(BUILD_STAMP) },
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        jntvip: resolve(__dirname, 'jnt-vip/index.html'),
        warehouse: resolve(__dirname, 'warehouse/index.html'),
      },
    },
  },
})
