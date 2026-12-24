# Cordillera Drive

Drive a silver gullwing coupe through a miniature Colombian valley at dusk. The ten storefronts share their names, positions and links with the native project index in `index.html`. Select **Projects** to skip the drive, park at any stop or contact Juan Mejía, Senior Software Engineer. The index also works without JavaScript or WebGL 2. Studio serves this folder at `/studio/game/`.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Steer, accelerate, brake and reverse | WASD or arrows | Left stick, RT / LT |
| Visit a cyan stop or restart a gold trial | Enter | A |
| Hover / land | H | Y |
| Jump / turbo | Space / Shift | X / RB |
| Recover at your last start | R | Back |
| Projects / trials | I / M | Start, then D-pad and A |
| Pause / resume | P or Esc | Start |

On touchscreens, hold a direction and a pedal together. Release the accelerator to park and open the doors. Choose a gold square on the map menu to start bowling, score a goal, jump the stripe or scatter coffee crates. Complete all four in one visit to meet the hummingbird. Retrying resets the props but keeps completed trials. The game pauses on focus loss and waits for you to resume. Reduced motion removes idle travel, bobbing, camera zoom and door transitions.

## Implementation

`drive.js` maps input to the fixed-step simulation in `physics.js`. The suspension follows a height field shared with the contact shadow. The car carries momentum off the ramp. Disc impulses transfer momentum to pins, crates and the ball. This is an original implementation inspired by the [Unity controls](https://github.com/JUANES545/PortfolioGame/tree/master/Assets/Scripts). The [classic WebJuan build](https://juanes545.github.io/WebJuan/) remains separate.

`city.js`, `streets.js` and `coupe.js` build geometry and textures locally. `model.js` merges painted triangles by block or moving part so Three.js can cull whole blocks. The drawing buffer caps at 2.2 million pixels and 1.65 DPR. No application build, CDN or Unity runtime is required. Serve the parent Studio directory with its [Three.js r128](../vendor/three-LICENSE.txt), [Space Grotesk](../art/OFL.txt) and project icons intact.

## Review

The **Cordillera Drive** workflow serves the Pages subpath on the runner and exercises Chrome with Playwright and SwiftShader. Inspect `drive-screens` for the starting view, storefronts, trials, touch layouts, fallback, automated accessibility findings and `metrics.json`. Bytes are encoded response bodies served by the runner, not a production transfer estimate. Draw calls and triangles describe individual frames. Software rendering, simulated controller input and touch emulation do not measure hardware performance or replace physical controller, phone and screen reader checks.
