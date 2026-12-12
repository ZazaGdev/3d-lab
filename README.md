# 3d-lab

Small experiments with 3D on the web, built in code with [three.js](https://threejs.org/).

Live: https://zazagdev.github.io/3d-lab/

## Experiments

- **Bedroom** (`movie-scenes/toy-story/`): a sunlit 1990s kid's bedroom with cloud wallpaper. Walk around at child height or fly the free camera. Live at https://zazagdev.github.io/3d-lab/movie-scenes/toy-story/

- **Bedroom in Arles** (`paintings/van-gogh-bedroom/`): Van Gogh's 1888 painting of his bedroom as a room to walk in, with flat colours, brush strokes and the view from his door. Live at https://zazagdev.github.io/3d-lab/paintings/van-gogh-bedroom/
- **The Starry Night** (`paintings/starry-night/`): Van Gogh's 1889 night sky over Saint-Remy as a place to look around, with the painting's layers at real depths and the world all round in its brushwork. Live at https://zazagdev.github.io/3d-lab/paintings/starry-night/
- **Pixel garage lab** (`originals/pixel-garage/`): an original pixel-art garage at night turned into a home inventor's lab, with glowing machines and a little round car. Live at https://zazagdev.github.io/3d-lab/originals/pixel-garage/
- **Red Keep diorama** (`fan-art/red-keep/`): fan art: a pixel-art Red Keep on a floating island above the clouds, with a dragon past the towers. Turn the island and zoom in on the castle. Live at https://zazagdev.github.io/3d-lab/fan-art/red-keep/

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
`movie-scenes/toy-story/assets/textures/SOURCES.md`.

The Bedroom (1888) by Vincent van Gogh; the five small wall-picture crops come from the Van Gogh
Museum's scan (Van Gogh Museum, Amsterdam, Vincent van Gogh Foundation), listed in
`paintings/van-gogh-bedroom/assets/SOURCES.md`.

The Starry Night: Vincent van Gogh, The Starry Night, 1889, The Museum of Modern Art, New York;
scan Google Art Project via Wikimedia Commons, public domain. The layer images are cut from that
scan, listed in `paintings/starry-night/assets/SOURCES.md`.

The pixel garage is an original pixel-art garage, everything built in code. The Red Keep diorama
is fan art, everything built in code, with no picture, logo or sound from the show. Everything
else is built in code too.
