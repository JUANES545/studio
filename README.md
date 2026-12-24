# Studio

[Juan Mejía’s portfolio](https://juanes545.github.io/studio/) · [Browser checks](https://github.com/JUANES545/studio/actions/workflows/studio.yml)

Explore six projects from Bogotá, Colombia. Select a project icon or go straight to [Selected work](https://juanes545.github.io/studio/#work) for source code, downloads and the Unity demo. The paths illustrate the portfolio, not user locations.

![Juan Mejía, software engineer in Bogotá, with a relief map of the Americas](art/studio.jpg)

## How it works

The site is static HTML, CSS and JavaScript. There is no application build step. Each featured `article` in `index.html` supplies its heading, category and map coordinates. `studio.js` uses those entries for the filters, keyboard-accessible markers and project links. Bogotá focuses the camera on Colombia and links to contact details. The academic project appears only in the list.

`terrain.js` loads [Three.js r128](https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.module.min.js) and the terrain when the map enters view. Drag horizontally or use the rotation and zoom buttons. Pause stops travel and particles. Reduced motion starts paused. Data Saver, unavailable WebGL 2 and context loss leave the static map and project navigation available. Without JavaScript the full catalog and contact links remain in the document.

## Terrain and artwork

- [Natural Earth 1:50m Admin 0 countries](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson), public domain. The model includes mainland and island polygons in the Americas, including French Guiana. The coast is simplified and small islands are generalized.
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) in Terrarium format at zoom 4. Heights in metres are `256 × R + G + B / 256 − 32768`, averaged over a 3 × 3 sample and clamped at sea level. [Source credits and licenses](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) also appear in the page footer.
- `art/americas.bin` contains the land and Colombia, in that order. Each block starts with four little-endian uint32 counts (vertices, triangle indices, shore indices, border indices). Each vertex is three int16 values: east × 128, metres, south × 128. East is `(longitude + 90) × cos(0.77 × latitude)` in degrees, south is `12 − latitude`. The three index lists use uint16. The model uses constrained triangulation of grid-clipped polygons. The poster and social image use the same projected geometry. Curvature, vertical scale and Colombia’s lift are artistic, not survey measurements.
- The Stolas and Superior illustrations are still frames from [my public profile](https://github.com/JUANES545/JUANES545/tree/main/profile), also the source of the secret-level cat. The project icons and Amon banner come from their linked repositories. The DeckBridge illustration diagrams playback over HTTPS, not a screenshot. [Amon View](https://github.com/JUANES545/amon-view) is a fork of [WindowScatter](https://github.com/RuoChen5251/WindowScatter).
- [Space Grotesk](art/OFL.txt) and [Three.js](vendor/three-LICENSE.txt) are served locally.

## Publishing

GitHub Pages serves the root of `master` at `/studio/`. Keep paths relative. Review the **Studio** workflow’s `studio-screens` artifact before promoting a feature through `develop` to `master`. The workflow runs Chrome with software WebGL, checks pixels from the isolated canvas and poster, exercises keyboard, touch, filters, reduced motion and context loss, and records automated accessibility findings. These checks do not measure physical GPU performance or replace screen reader testing.
