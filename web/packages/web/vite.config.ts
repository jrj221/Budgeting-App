import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Vite only exposes VITE_* variables by default; also expose EXPO_PUBLIC_* so the web app can
  // read the same variable names as the iPhone app.
  envPrefix: ['VITE_', 'EXPO_PUBLIC_'],
})
