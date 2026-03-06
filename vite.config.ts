import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  // GitHub Pages 部署时需要设置仓库名作为 base 路径
  const base = process.env.GITHUB_ACTIONS ? '/AI_Pet_Detective/' : '/';
  return {
    base,
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.SILICONFLOW_API_KEY': JSON.stringify(
        env.SILICONFLOW_API_KEY || process.env.SILICONFLOW_API_KEY || ''
      ),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
