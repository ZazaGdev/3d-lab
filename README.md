# 3d-lab

Small experiments with 3D on the web, built in code with [three.js](https://threejs.org/).

Live: https://zazagdev.github.io/3d-lab/

## Experiments

- **Bedroom** (`movie-scenes/toy-story/`): a sunlit 1990s kid's bedroom with cloud wallpaper. Walk around at child height or fly the free camera. Live at https://zazagdev.github.io/3d-lab/movie-scenes/toy-story/

It looks best in a browser with WebGPU; other browsers get a lighter WebGL 2 version.

## Run it

```
npm install
npm run dev
npm run build
```

`npm run dev` starts the dev server, and `npm run build` writes the site to `dist/`.

## Credits

The photo texture maps are CC0 from ambientCG and Poly Haven, listed in
`movie-scenes/toy-story/assets/textures/SOURCES.md`. Everything else is built in code.
