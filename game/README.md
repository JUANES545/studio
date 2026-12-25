# Cordillera Drive

Start above a Bogotá intersection in the Cóndor GT. Follow the cable cars toward Monserrate, pass the Stolas theater or find the record shop at Vinilos. Open **Pause → Classic DeLorean** to change cars without losing your place.

Select **Projects** to skip the drive, park at any of the ten stops or contact Juan Mejía, Senior Software Engineer. Choosing a project opens only its GitHub link, short description and available demos or downloads. **All projects** returns to the index. **Resume** returns to the street. The same catalog works without JavaScript or WebGL 2. [Play Cordillera Drive](https://juanes545.github.io/studio/game/) or browse the [Three.js source](https://github.com/JUANES545/studio/tree/master/game).

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Steer, accelerate, brake and reverse | WASD or arrows | Left stick, RT / LT |
| Visit a cyan stop or restart a gold trial | Enter | A |
| Hover / land | H | Y |
| Jump / turbo | Space / Shift | X / RB |
| Recover at your last start | R | Back |
| Projects / trials | I / M | Start, then D-pad and A |
| Pause / resume | P or Esc | Start |

Hover is on at the start. Press **H** to land and unfold the wheels. On a touchscreen, drag the left stick up to accelerate, down to brake or reverse, and sideways to steer. Release to coast. Use the right thumb to hold **Turbo**, tap **Jump**, switch **Hover** or interact at a stop. Jumps recharge in two seconds. **Recover** returns you to your last start. The speaker button enables synthesized sound. The motor and effects share a limit of two oscillator voices. The audio context starts only on request and suspends when muted, paused or out of focus.

Open the map to start bowling, score a goal, jump the stripe or scatter coffee crates. When the ball crosses the goal line between the posts, a tricolor burst marks the goal. Retrying resets the props but keeps completed trials. Complete all four gold trials in one visit to meet the hummingbird.

The red dot east of Mercado marks an optional detour, Patio de las Ánimas. Press Enter near the chalk circle to light or extinguish its flames. It does not affect the score. The game waits for you to resume after focus loss. Reduced motion stops idle animation, bobbing, camera zoom and flame movement, and replaces the goal burst with a static message.

## Implementation

`drive.js` maps input to the 90 Hz simulation in `physics.js`. Four corner probes sample the ramp height field. Their compression and velocity relative to the slope drive lift, pitch and roll. With a 1,000 kg chassis and 12,500 N per support at full compression, the 2 m springs balance gravity at about 1.61 m. The center probe cuts thrust and lateral grip above 5 m while allowing rotation. The model uses damped angular motion. Turbo multiplies thrust by 2.5 before the circuit’s 36 m/s speed cap. The jump impulse adds 9 m/s. Disc impulses transfer momentum to pins, crates and the ball.

`city.js`, `courtyard.js` and `streets.js` build the city locally. `model.js` merges painted triangles by block or moving part so Three.js can cull whole blocks. The drawing buffer caps at 2.2 million pixels and 1.65 DPR. No application build or CDN is required. Serve the parent Studio directory with its [Three.js r128](../vendor/three-LICENSE.txt), [Space Grotesk](../art/OFL.txt) and project icons intact.

The night scene uses a fixed viewing direction. The street texture includes broken streaks of reflected light at storefronts and street lamps. Headlight and suspension pools move with the car. Small additive quads share one falloff texture for the neon halos. This keeps the scene in one render pass without a full-screen bloom filter. The DeLorean’s cyan seams follow its existing texture coordinates. Propulsion rings switch off on landing.

## Vehicle asset

`condor.js` builds the original Cóndor GT from body and canopy cross sections, a shared turbine mesh and separate light strips. Both cars use the same suspension and controls.

Only when you select **Classic DeLorean** does `coupe.js` load the optimized version of the purchased `Delorean2` prefab supplied for this game from [PortfolioGame at 0cd3def](https://github.com/JUANES545/PortfolioGame/tree/0cd3defdf1937b56ce26948876602012e725de6d/Assets/Prefabs/Delorean). The original creator retains rights to the model and textures. Permission for their use here does not grant a separate license to reuse the asset.

The conversion keeps the 1,099 vertices, source normals, UV seams and all 1,090 distinct triangles. It removes duplicate triangles and unused tangents, maps the nose to −Z and packs the body and four wheel components in `delorean.bin`. The original material’s color and emission maps use 1024 px and 512 px WebP textures. Together these three files add 91,412 bytes. The wheels turn from horizontal to vertical on landing. The doors are part of the textured shell, with no separate door meshes or interior, so they stay closed.

## Review

The **Cordillera Drive** workflow serves the Pages subpath on the runner and exercises Chrome with Playwright and SwiftShader. Inspect `drive-screens` for the vehicle views, storefronts, courtyard, trials, touch layouts, fallback, automated accessibility findings and `metrics.json`. `readyMs` measures navigation to first render submission. Bytes are encoded response bodies served by the runner, not a production transfer estimate. Draw calls and triangles describe individual frames. The suspension checks feed the same physics loop simulated 30, 60, 90 and 144 Hz frame intervals on flat ground and slopes. These are not measured frame rates. Software rendering, simulated controller input and touch emulation do not replace physical controller, phone, listening and screen reader checks.
