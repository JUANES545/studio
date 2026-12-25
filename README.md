# Studio

[Juan Mejía · Senior Software Engineer](https://juanes545.github.io/studio/) · [Browser checks](https://github.com/JUANES545/studio/actions/workflows/studio.yml)

## [Play Cordillera Drive](https://juanes545.github.io/studio/game/)

[![The Cóndor GT in Central Plaza at night. Play Cordillera Drive.](art/arrival.webp)](https://juanes545.github.io/studio/game/)

Drive through Bogotá, race on the Andes Circuit or visit the five app demos at the neon storefronts. Play with a keyboard, touchscreen or gamepad. [Controls](game/README.md) · [Three.js source](https://github.com/JUANES545/studio/tree/master/game)

[Selected work](https://juanes545.github.io/studio/#work) takes you directly to five apps and four academic projects, with source code and downloads. Use [Contact](https://juanes545.github.io/studio/#contact) for private email and LinkedIn. [GitHub issues](https://github.com/JUANES545/studio/issues/new) are public and intended for project questions only.

## How it works

The site is static HTML, CSS and JavaScript. There is no application build step. Each featured `article` in `index.html` supplies its heading, preview, category and symbolic map coordinates. Hover or focus a marker for a preview, then click, tap or press Enter to select it. Bogotá links to contact details. The paths illustrate projects, not user locations. Try the phone controls in the [DeckBridge demo](https://juanes545.github.io/studio/#bridge): playback and volume are simulated in the page, with no audio, network requests or device commands.

Cordillera Drive has a direct play link in the hero and a standalone showcase at `#game`, before Selected work. The whole panorama is a link, including the `#cat` bookmark. Neither the showcase nor its map marker disappears when filtering. Filters apply to the five apps (`#stolas`, `#superior`, `#amon`, `#deck`, `#agent`) and academic work (`#focus`, `#solventa`, `#solventa-web`, `#vinilos`). Studio never preloads the game runtime or videos. Both experiences import the same `vendor/three.module.min.js`. Use **Pause → Contact** in the game to return to `#contact`.

`terrain.js` loads [Three.js r128](https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.module.min.js) and the terrain when the map enters view. Drag horizontally or use the rotation and zoom buttons. The side light and perspective respond to the pointer. `andes.js` draws a stylized mountain pass with a tricolor road behind the page, not a geographic model. It shares the animation loop, caps resolution and targets at most 30 background updates per second. Pause stops travel and particles and hides the moving background. Reduced motion starts paused. Data Saver, unavailable WebGL 2 and map context loss leave the static map and project navigation available. Without JavaScript the full catalog and contact links remain in the document.

## Terrain and artwork

- [Natural Earth 1:50m Admin 0 countries](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson), public domain. The model includes mainland and island polygons in the Americas, including French Guiana. The coast is simplified and small islands are generalized.
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) in Terrarium format at zoom 4. Heights in metres are `256 × R + G + B / 256 − 32768`, averaged over a 3 × 3 sample and clamped at sea level. [Source credits and licenses](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) also appear in the page footer.
- `art/americas.bin` contains the land and Colombia, in that order. Each block starts with four little-endian uint32 counts (vertices, triangle indices, shore indices, border indices). Each vertex is three int16 values: east × 128, metres, south × 128. East is `(longitude + 90) × cos(0.77 × latitude)` in degrees, south is `12 − latitude`. The three index lists use uint16. The model uses constrained triangulation of grid-clipped polygons. The poster and social image use the same projected geometry. Curvature, vertical scale and Colombia’s lift are artistic, not survey measurements.
- The Stolas and Superior illustrations are still frames from [my public profile](https://github.com/JUANES545/JUANES545/tree/main/profile), also the source of the secret-level cat. The project icons and Amon banner come from their linked repositories. The DeckBridge illustration diagrams playback over HTTPS, not a screenshot. [Amon View](https://github.com/JUANES545/amon-view) is a fork of [WindowScatter](https://github.com/RuoChen5251/WindowScatter).
- [Space Grotesk](art/OFL.txt) and [Three.js](vendor/three-LICENSE.txt) are served locally.
- `art/arrival.webp` shows the Cóndor GT beside the Central Plaza sculpture. It is a lazy-loaded 1440 × 900 WebP conversion of `arrival-webgl.png` from the [Cordillera Drive browser run](https://github.com/JUANES545/studio/actions/runs/51818664652). See [vehicle credits](game/README.md#vehicle-asset) for both cars.

## Publishing

GitHub Pages serves the root of `master` at `/studio/`. Keep paths relative. Review `studio-screens` and the [game artifacts](game/README.md#review) from the **Studio** and **Cordillera Drive** workflows before promoting a feature through `develop` to `master`. Studio checks all ten entries, matches the five featured apps to the game and checks navigation back to Contact. It runs Chrome with software WebGL, checks pixels from the isolated canvas, background and poster, exercises project previews, keyboard, touch, filters, simulated controls, email copying, reduced motion and context loss, and records automated accessibility findings. These checks do not measure physical GPU performance or replace screen reader testing.
