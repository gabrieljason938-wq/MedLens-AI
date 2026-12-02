import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const projectDir = import.meta.dirname || path.resolve('.');

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(projectDir, 'dist');
          const srcAssets = path.resolve(projectDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(projectDir, '.'),
        'canvg': path.resolve(projectDir, 'src/utils/emptyModule.ts'),
        'html2canvas': path.resolve(projectDir, 'src/utils/emptyModule.ts'),
        'dompurify': path.resolve(projectDir, 'src/utils/emptyModule.ts'),
      },
    },
    optimizeDeps: {
      include: ['jspdf', 'jspdf-autotable', 'pdfjs-dist', 'three', '@react-three/fiber', '@react-three/drei'],
    },
    build: {
      chunkSizeWarningLimit: 4000,
      rollupOptions: {
        external: ['html2canvas', 'dompurify', 'canvg'],
        output: {
          manualChunks(id: string) {
            if (id.includes('three') || id.includes('@react-three')) {
              return 'three-bundle';
            }
            if (id.includes('jspdf') || id.includes('pdfjs-dist')) {
              return 'pdf-bundle';
            }
            if (id.includes('firebase')) {
              return 'firebase-bundle';
            }
            if (id.includes('recharts')) {
              return 'charts-bundle';
            }
          },
        },
      },
      rolldownOptions: {
        external: ['html2canvas', 'dompurify', 'canvg'],
        output: {
          codeSplitting: true,
          manualChunks(id: string) {
            // Shared React runtime must not be pulled into a lazy 3D vendor chunk.
            const normalized = id.replaceAll('\\', '/');
            if (/\/node_modules\/(react|react-dom|scheduler|react-is|@babel\/runtime)\//.test(normalized)) return 'vendor-react';
            if (id.includes('node_modules')) {
              if (id.includes('three')) return 'vendor-three';
              if (id.includes('firebase')) return 'vendor-firebase';
              if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
              if (id.includes('lucide-react')) return 'vendor-icons';
            }
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
