# Cordillera Drive

Start above a Bogotá intersection in the DeLorean from my Unity project. Follow the cable cars toward Monserrate, pass the Stolas theater or find the record shop at Vinilos. Each storefront shares its name, position and links with the native project index in `index.html`. Select **Projects** to skip the drive, park at any of the ten stops or contact Juan Mejía, Senior Software Engineer. The index also works without JavaScript or WebGL 2. Studio serves this folder at `/studio/game/`.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Steer, accelerate, brake and reverse | WASD or arrows | Left stick, RT / LT |
| Visit a cyan stop or restart a gold trial | Enter | A |
| Hover / land | H | Y |
| Jump / turbo | Space / Shift | X / RB |
| Recover at your last start | R | Back |
| Projects / trials | I / M | Start, then D-pad and A |
| Pause / resume | P or Esc | Start |

Hover is on at the start. Press **H** to land and unfold the wheels. On touchscreens, hold a direction and a pedal together. Jumps recharge in two seconds. The speaker button enables synthesized sound. The motor and effects share a limit of two oscillator voices. The audio context starts only on request and suspends when muted, paused or out of focus.

Open the map to start bowling, score a goal, jump the stripe or scatter coffee crates. Complete all four gold trials in one visit to meet the hummingbird. Retrying resets the props but keeps completed trials. The red dot east of Mercado marks an optional detour, Patio de las Ánimas. Press Enter near the chalk circle to light or extinguish its flames. It does not affect the score. The game waits for you to resume after focus loss. Reduced motion stops idle animation, bobbing, camera zoom and flame movement.

## Implementation

`drive.js` maps input to the 90 Hz simulation in `physics.js`. It adapts the [Unity controller](https://github.com/JUANES545/PortfolioGame/blob/master2/Assets/Scripts/HoverController.cs) and [Prototype 1 scene](https://github.com/JUANES545/PortfolioGame/blob/master2/Assets/Scenes/Prototype%201.unity). Four corner probes sample the ramp height field. Their compression and velocity relative to the slope drive lift, pitch and roll. With a 1,000 kg chassis and 12,500 N per support at full compression, the 2 m springs balance gravity at about 1.61 m. The center probe cuts thrust and lateral grip above 5 m while allowing rotation. The model uses damped angular motion rather than a full Unity rigid body. Turbo multiplies thrust by 2.5 before the circuit’s 36 m/s speed cap. The jump impulse adds 9 m/s. Disc impulses transfer momentum to pins, crates and the ball. The [classic WebJuan build](https://juanes545.github.io/WebJuan/) remains separate.

`city.js`, `courtyard.js` and `streets.js` build the city locally. `model.js` merges painted triangles by block or moving part so Three.js can cull whole blocks. The drawing buffer caps at 2.2 million pixels and 1.65 DPR. No application build, CDN or Unity runtime is required. Serve the parent Studio directory with its [Three.js r128](../vendor/three-LICENSE.txt), [Space Grotesk](../art/OFL.txt) and project icons intact.

## Vehicle asset

`coupe.js` loads the optimized version of the purchased `Delorean2` prefab supplied for this game from [PortfolioGame at 0cd3def](https://github.com/JUANES545/PortfolioGame/tree/0cd3defdf1937b56ce26948876602012e725de6d/Assets/Prefabs/Delorean). The original creator retains rights to the model and textures. Permission for their use here does not grant a separate license to reuse the asset.

The conversion keeps the 1,099 vertices, source normals, UV seams and all 1,090 distinct triangles. It removes duplicate triangles and unused tangents, maps the nose to −Z and packs the body and four wheel components in `delorean.bin`. The original material’s color and emission maps use 1024 px and 512 px WebP textures. Together these three files add 91,412 bytes. The wheels turn from horizontal to vertical on landing. The doors are part of the textured shell, with no separate door meshes or interior, so they stay closed.

## Review

The **Cordillera Drive** workflow serves the Pages subpath on the runner and exercises Chrome with Playwright and SwiftShader. Inspect `drive-screens` for the vehicle views, storefronts, courtyard, trials, touch layouts, fallback, automated accessibility findings and `metrics.json`. `readyMs` measures navigation to first render submission. Bytes are encoded response bodies served by the runner, not a production transfer estimate. Draw calls and triangles describe individual frames. The suspension checks feed the same physics loop simulated 30, 60, 90 and 144 Hz frame intervals on flat ground and slopes. These are not measured frame rates. Software rendering, simulated controller input and touch emulation do not replace physical controller, phone, listening and screen reader checks.
