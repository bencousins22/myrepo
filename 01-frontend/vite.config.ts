import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(async () => ({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: process.env.TAURI_PLATFORM == "windows" ? "chrome105" : "safari13",
    minify: !process.env.TAURI_DEBUG ? "esbuild" : false,
    sourcemap: !!process.env.TAURI_DEBUG,
    chunkSizeWarningLimit: 1000, // Increase limit to 1000KB to reduce warnings
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // Vendor chunks
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) {
              return 'vendor-react';
            }
            if (id.includes('@radix-ui') || id.includes('lucide-react') || id.includes('tailwindcss')) {
              return 'vendor-ui';
            }
            if (id.includes('recharts') || id.includes('d3')) {
              return 'vendor-charts';
            }
            if (id.includes('monaco') || id.includes('@monaco-editor')) {
              return 'vendor-monaco';
            }
            if (id.includes('@xterm') || id.includes('xterm')) {
              return 'vendor-terminal';
            }
            if (id.includes('firebase') || id.includes('@firebase')) {
              return 'vendor-firebase';
            }
            if (id.includes('tauri') || id.includes('@tauri')) {
              return 'vendor-tauri';
            }
            // Group other large libraries
            if (id.includes('date-fns') || id.includes('uuid') || id.includes('axios')) {
              return 'vendor-utils';
            }
            return 'vendor-other';
          }
          // Application chunks
          if (id.includes('src/components')) {
            if (id.includes('charts') || id.includes('Chart')) {
              return 'app-charts';
            }
            if (id.includes('terminal') || id.includes('Terminal')) {
              return 'app-terminal';
            }
            if (id.includes('auth') || id.includes('Auth')) {
              return 'app-auth';
            }
            return 'app-components';
          }
          if (id.includes('src/dashboard')) {
            return 'app-dashboard';
          }
          if (id.includes('src/styles')) {
            return 'app-styles';
          }
        },
      },
    },
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      '@radix-ui/react-accordion',
      '@radix-ui/react-dialog',
      '@ariakit/react',
      '@ariakit/react-core',
      'lucide-react',
      'recharts',
      '@monaco-editor/react',
      '@xterm/xterm',
      'framer-motion',
    ],
    exclude: ['@floating-ui/core', '@floating-ui/dom', '@floating-ui/utils'],
    force: true,
  },
}))
