import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    server: { port: 5173 },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('/node_modules/recharts/'))
                        return 'charts';
                    if (id.includes('/node_modules/victory-vendor/'))
                        return 'chart-vendor';
                    if (id.includes('/node_modules/leaflet/') || id.includes('/node_modules/react-leaflet/'))
                        return 'maps';
                    if (id.includes('/node_modules/@auth0/'))
                        return 'auth';
                },
            },
        },
    },
});
