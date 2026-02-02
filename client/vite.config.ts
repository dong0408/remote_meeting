import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import fs from 'fs'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        vue(),
        UnoCSS(),
    ],
    server: {
        host: true, // Listen on all addresses (0.0.0.0)
        https: {
            key: fs.readFileSync(path.resolve(__dirname, '../certs/key.pem')),
            cert: fs.readFileSync(path.resolve(__dirname, '../certs/cert.pem')),
        }
    }
})
