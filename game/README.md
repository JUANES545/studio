# Cordillera Drive

Start above a Bogotá intersection in the Cóndor GT. Follow the cable cars toward Monserrate, pass the Stolas theater or find the record shop at Vinilos. Open **Pause** to change cars, toggle sound or rain, or reveal **Controls**.

Select **Projects** to skip the drive, park at any of the ten stops or contact Juan Mejía, Senior Software Engineer. Choosing a project opens only its GitHub link, short description and available demos or downloads. **All projects** returns to the index. **Resume** returns to the street. The same catalog works without JavaScript or WebGL 2. [Play Cordillera Drive](https://juanes545.github.io/studio/game/) or browse the [Three.js source](https://github.com/JUANES545/studio/tree/master/game).

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Steer, accelerate, brake and reverse | WASD or arrows | Left stick, RT / LT or R2 / L2 |
| Visit a stop, retry or select | Enter | A or cross |
| Hover / land | H | Y or triangle |
| Jump / turbo | Space / Shift | X / RB or square / R1 |
| Recover or reset the current lap | R | View or Share |
| Toggle rain | V | Left stick click |
| Projects / map | I / M | LB or L1 / right stick click |
| Pause / resume | P or Esc | Menu or Options |
| Move through menus / close | Tab / Esc | D-pad / B or circle |
| Full screen / restore | F | Use the screen button |

In hover mode, point the touch or controller stick toward a spot on the screen. The car turns the shorter way toward it. Stick travel controls speed, and releasing the stick slows the car. On wheels, move the stick sideways to steer and up or down to accelerate, brake or reverse. Steering becomes less sensitive at speed. On touchscreens, hold the lightning bolt for turbo and tap the up arrow to jump. The car icon switches modes. Jumps recharge in two seconds.

The game uses the browser’s standard Gamepad API layout. Sony and Microsoft identifiers select PlayStation and Xbox prompts. Other standard pads use neutral button numbers. Unknown raw layouts are not guessed. The last active input takes over; return held controls to neutral after switching or closing a menu. When the browser cannot enter full screen, the same button switches to a reduced HUD inside the current tab. Browser controls may remain visible.

## Central Plaza

Open the map and choose **Central Plaza**. Hit the letters of **JUANES DEVELOPER** in either drive mode to scatter them. The map’s **Reset letters** action returns the sign and the car to their starting positions. **Sculpture** opens a close view of Juan, his two dogs and a motorcycle. Select **Back** or press **Escape** to drive again. The raised bronze base keeps vehicles away.

`plaza.js` tracks the independent letter bodies and the hidden courtyard state. `square.js` builds the sign from solid glyphs. `sculpture.js` combines the bronze forms and turquoise inlays into two meshes. The dogs, crown, wings and bike are original geometry.

## Andes Circuit

Take the east road past the Arcade or open the map and select **Andes Circuit**. Cross the checkered line heading north. Follow the arrows clockwise through four gates and return to the line. The cyan ring on the minimap marks the next crossing. The far straight has a speed trap. The map shows your best lap and speed for this visit.

The 351 m loop climbs 8 m. The timer checks signed travel along the course at every physics tick. Leaving the course, reversing more than two metres, skipping a section or recovering cancels the current attempt. Cross the line again to restart. **Recover** puts the car back on the grid. The west turn before the finish leads back to Bogotá.

Open the map to start bowling, score a goal, jump the stripe or scatter coffee crates. When the ball crosses the goal line between the posts, a tricolor burst marks the goal. Retrying resets the props but keeps completed trials. Complete all four gold trials in one visit to meet the hummingbird.

The red dot east of the Market marks the Courtyard of Spirits. Press Enter nearby to light or extinguish the circle. Stay inside for six uninterrupted seconds of play to change the city and circuit. Pausing stops the countdown. Leaving early cancels it. Choose **Return to night** at the circle or in the pause menu to restore your previous rain setting. Leave the circle before triggering it again. The transition keeps the same roads, projects, scores and lap records.

`inferno.js` builds the fire, horned skulls and embers on first activation. The sculpture has its own lighting for close viewing. Reduced motion stops ambient animation, rain streaks, turbo trails, bobbing, camera zoom and flame movement, and replaces the goal burst with a static message.

## Implementation

`drive.js` maps input to the 90 Hz simulation in `physics.js`. In hover mode, `city.js` projects stick direction onto the horizontal plane through the vehicle along the camera ray. Keyboard driving retains relative steering. Four corner probes sample the ramp height field. Their compression and velocity relative to the slope drive lift, pitch and roll. With a 1,000 kg chassis and 12,500 N per support at full compression, the 2 m springs balance gravity at about 1.61 m. The center probe cuts thrust and lateral grip above 5 m while allowing rotation. The circuit caps forward speed at 36 m/s. The jump impulse adds 9 m/s. Disc impulses transfer momentum to pins, crates and the ball.

`city.js`, `courtyard.js` and `streets.js` build the city locally. `model.js` merges painted triangles by block or moving part so Three.js can cull whole blocks. The drawing buffer caps at 2.2 million pixels and 1.65 DPR. No application build or CDN is required. Serve the parent Studio directory with its [Three.js r128](../vendor/three-LICENSE.txt), [Space Grotesk](../art/OFL.txt) and project icons intact.

The night scene uses a fixed viewing direction. The street texture includes broken streaks of reflected light at storefronts and street lamps. Headlight and suspension pools move with the car. Small additive quads share one falloff texture for the neon halos. This keeps the scene in one render pass without a full-screen bloom filter. The DeLorean’s cyan seams follow its existing texture coordinates. Propulsion rings switch off on landing.

`circuit.js` defines the gates, grade and course boundaries shared by the simulation and `pass.js`. `effects.js` reuses one rain buffer and instanced ripples. A fixed history of rear axle positions drives twin ribbons of embers. Only forward turbo with the tires down adds new flames. The trails fade in world space and clear on recovery. Hover turbo extends the blue propulsion light instead.

Sound starts off. Select the speaker to enable two reusable oscillator voices and one noise loop. The engine responds to throttle, speed and drive mode. Filtered noise mixes rain and turbo air with the motor, landing and event cues. Muting, losing focus and pausing suspend the audio context.

## Vehicle asset

`condor.js` builds the original Cóndor GT from body and canopy cross sections, a shared turbine mesh and separate light strips. Both cars use the same suspension and controls.

Only when you select **Classic DeLorean** does `coupe.js` load the optimized version of the purchased `Delorean2` prefab supplied for this game from [PortfolioGame at 0cd3def](https://github.com/JUANES545/PortfolioGame/tree/0cd3defdf1937b56ce26948876602012e725de6d/Assets/Prefabs/Delorean). The original creator retains rights to the model and textures. Permission for their use here does not grant a separate license to reuse the asset.

The conversion keeps the 1,099 vertices, source normals, UV seams and all 1,090 distinct triangles. It removes duplicate triangles and unused tangents, maps the nose to −Z and packs the body and four wheel components in `delorean.bin`. The original material’s color and emission maps use 1024 px and 512 px WebP textures. Together these three files add 91,412 bytes. The wheels turn from horizontal to vertical on landing. The doors are part of the textured shell, with no separate door meshes or interior, so they stay closed.

## Review

The **Cordillera Drive** workflow serves the Pages subpath on the runner and exercises Chrome with Playwright and SwiftShader. Inspect `drive-screens` for the circuit, weather, turbo trails, storefronts, trials, touch layouts, fallback, automated accessibility findings and `metrics.json`. `readyMs` measures navigation to first render submission. Bytes are encoded response bodies served by the runner, not a production transfer estimate. Draw calls and triangles describe individual frames. The suspension checks feed the same physics loop simulated 30, 60, 90 and 144 Hz frame intervals on flat ground and slopes. These are not measured frame rates. Software rendering, simulated controller input and touch emulation do not replace physical controller, phone, listening and screen reader checks.
