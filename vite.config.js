import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// One HTML entry per experiment, plus the lab's index page.
export default defineConfig({
  base: './',
  resolve: {
    // Point bare `three` at the WebGPU build so our code and the three addons share one
    // three build (it contains every core class). Only the exact name: `three/webgpu`,
    // `three/tsl` and `three/addons/...` resolve as usual.
    alias: [{ find: /^three$/, replacement: 'three/webgpu' }],
  },
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        cloudBedroom: resolve(import.meta.dirname, 'movie-scenes/toy-story/index.html'),
        vanGoghBedroom: resolve(import.meta.dirname, 'paintings/van-gogh-bedroom/index.html'),
        pixelGarageLab: resolve(import.meta.dirname, 'originals/pixel-garage/index.html'),
        starryNight: resolve(import.meta.dirname, 'paintings/starry-night/index.html'),
        redKeep: resolve(import.meta.dirname, 'fan-art/red-keep/index.html'),
      },
    },
  },
});
