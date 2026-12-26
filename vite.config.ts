import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tw from '@tailwindcss/vite'
export default defineConfig({plugins:[react(),tw()],server:{proxy:{'/socket.io':{target:'http://localhost:3000',ws:true}}}})
