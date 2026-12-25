# Cordillera Drive

Start above a Bogotá intersection in the Cóndor GT. Follow the cable cars toward Monserrate or stop at the Stolas theater. Open **Pause** to change cars, toggle sound or rain, or contact Juan Mejía. The gamepad icon opens a guide for the device you’re using.

Drive to a cyan circle for Stolas Captions, Superior Controller, Amon View, DeckBridge or DeckBridge Agent. Tap the circle or the car inside it, or press E to watch the app in action. Use the player to pause or enable audio. The close icon returns you to the same spot. For direct access to all ten entries, visit [Studio](../#work). Without JavaScript or WebGL 2, the five app links remain available on the game page.

The game requests a local MP4 only when you open a stop. DeckBridge and its desktop Agent share the same presentation. Closing the dialog releases the player. If your browser blocks playback, use the play button. Project links remain available if a video fails. [Play Cordillera Drive](https://juanes545.github.io/studio/game/) or browse the [Three.js source](https://github.com/JUANES545/studio/tree/master/game).

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Steer, accelerate, brake and reverse | WASD or arrows | Left stick, RT / LT or R2 / L2 |
| Visit a stop, retry or inspect | E | A or cross |
| Hover / land | H | Y or triangle |
| Jump / turbo | Space / Shift | X / RB or square / R1 |
| Recover or reset the current lap | R | View or Share |
| Toggle rain | V | Left stick click |
| Map | M | Right stick click |
| Pause / resume | P or Esc | Menu or Options |
| Move through menus | Arrows or Tab / Shift+Tab | D-pad or left stick |
| Select / back | Enter or Space / Esc | A or cross / B or circle |
| Video playback / sound | Native player controls | A or cross on the player / X or square |

Arrows and the D-pad follow the layout on screen. Hold a direction to repeat. Back returns from the guide or map to the pause button that opened it. Opening the map directly from the road makes Back return to the car. Use Tab to leave the video player without changing playback. Outside the player, M toggles sound while a video is open.

In hover mode, point the touch or controller stick toward a spot on the screen. The car turns the shorter way toward it. Stick travel controls speed, and releasing the stick slows the car.

On wheels, slide the left control sideways to steer. Hold the green chevrons to accelerate or the red arrow to brake and then reverse. Hold the lightning bolt, Shift or RB/R1 to launch with turbo from a standstill. Brake and reverse take priority over turbo. In hover mode, turbo only boosts forward thrust or stick movement.

The car icon switches modes. Release held controls before driving in the new mode. Tap the up arrow to jump. Jumps recharge in two seconds.

The game uses the browser’s standard Gamepad API layout. Sony and Microsoft identifiers select PlayStation and Xbox prompts. Other standard pads use neutral button numbers. Unknown raw layouts are not guessed. The last active input takes over; return held controls to neutral after switching or closing a menu. The canvas follows the available viewport when you rotate your phone or resize the window.

## Central Plaza

Open the minimap and choose the columns for **Central Plaza**. Hit the letters of **JUANES DEVELOPER** in either drive mode to scatter them. Tap the amber ring to reset the sign and car. The bust opens a close view of Juan, his two dogs and a motorcycle. Select the X or press **Escape** to drive again. The raised bronze base keeps vehicles away.

`plaza.js` tracks the independent letter bodies and the hidden courtyard state. `square.js` builds the sign from solid glyphs. `sculpture.js` combines the bronze forms and turquoise inlays into two meshes. The dogs, crown, wings and bike are original geometry.

## Andes Circuit

Take the east road past the Arcade or select the checkered flag on the map for **Andes Circuit**. Cross the start line heading north. Follow the arrows clockwise through four gates and return to the line. The cyan ring on the minimap marks the next crossing. The far straight has a speed trap. The race timer shows the trap speed and your best lap.

The 351 m loop climbs 8 m. The timer checks signed travel along the course at every physics tick. Leaving the course, reversing more than two metres, skipping a section or recovering cancels the current attempt. Cross the line again to restart. **Recover** puts the car back on the grid. The west turn before the finish leads back to Bogotá.

Open the map to start bowling, score a goal, jump the stripe or scatter coffee crates. When the ball crosses the goal line between the posts, a tricolor burst marks the goal. Tap the activity area or your car inside it to retry without losing completed trials. Complete all four gold trials in one visit to meet the hummingbird.

The red dot east of the Market marks the Courtyard of Spirits. Stay inside for six seconds of play to change the city and circuit. The gold arc tracks your progress. Pausing stops the countdown. Leaving early cancels it. Choose the moon in **Pause** to restore the night and your previous rain setting. Leave the circle before triggering it again. The transition keeps the same roads, projects, scores and lap records.

`inferno.js` builds the fire, horned skulls and embers on first activation. The sculpture has its own lighting for close viewing. Reduced motion stops ambient animation, rain streaks, turbo trails, bobbing, camera zoom and flame movement, and replaces the goal burst with a static message.

## Implementation

`drive.js` maps input to the 90 Hz simulation in `physics.js`. In hover mode, `city.js` projects stick direction onto the horizontal plane through the vehicle along the camera ray. Keyboard driving retains relative steering. Four corner probes sample the ramp height field. Their compression and velocity relative to the slope drive lift, pitch and roll. With a 1,000 kg chassis and 12,500 N per support at full compression, the 2 m springs balance gravity at about 1.61 m. The center probe cuts thrust and lateral grip above 5 m while allowing rotation. The circuit caps forward speed at 36 m/s. The jump impulse adds 9 m/s. Disc impulses transfer momentum to pins, crates and the ball.

`city.js`, `courtyard.js` and `streets.js` build the city locally. `model.js` merges painted triangles by block or moving part. Visible pins, crates, the ball and their shadows use four instanced batches. `zone.js` shares one hologram between stops and projects pointer coordinates through the camera to the active area. The drawing buffer caps at 2.2 million pixels and 1.65 DPR. No application build or CDN is required. Serve the parent Studio directory with its [Three.js r128](../vendor/three-LICENSE.txt), [Space Grotesk](../art/OFL.txt) and project icons intact.

Both cars extend and retract their wheels as the suspension changes height. Longitudinal and lateral acceleration adjust the spring extension, pitch and bank. The transition can reverse in midair without resetting velocity. The camera follows the chassis rather than the small idle motion of the body.

The night scene uses a fixed viewing direction. The street texture includes broken streaks of reflected light at storefronts and street lamps. Headlight and suspension pools move with the car. Small additive quads share one falloff texture for the neon halos. This keeps the scene in one render pass without a full-screen bloom filter. The DeLorean’s cyan seams follow its existing texture coordinates. Propulsion rings switch off on landing.

`circuit.js` defines the gates, grade and course boundaries shared by the simulation and `pass.js`. `effects.js` reuses one rain buffer and instanced ripples. A fixed history of rear axle positions drives twin ribbons of embers. Only forward turbo with the tires down adds new flames. The trails fade in world space and clear on recovery. Hover turbo extends the blue propulsion light instead.

Sound starts off. Select the speaker to enable two reusable oscillator voices and one noise loop. The engine responds to throttle, speed and drive mode. Filtered noise mixes rain and turbo air with the motor, landing and event cues. Muting, losing focus and pausing suspend the audio context.

## Vehicle asset

`condor.js` builds the original Cóndor GT from body and canopy cross sections, a shared turbine mesh and separate light strips. Both cars use the same suspension and controls.

Only when you select **Classic DeLorean** does `coupe.js` load the optimized version of the purchased `Delorean2` prefab supplied for this game from [PortfolioGame at 0cd3def](https://github.com/JUANES545/PortfolioGame/tree/0cd3defdf1937b56ce26948876602012e725de6d/Assets/Prefabs/Delorean). The original creator retains rights to the model and textures. Permission for their use here does not grant a separate license to reuse the asset.

The conversion keeps the 1,099 vertices, source normals, UV seams and all 1,090 distinct triangles. It removes duplicate triangles and unused tangents, maps the nose to −Z and packs the body and four wheel components in `delorean.bin`. The original material’s color and emission maps use 1024 px and 512 px WebP textures. Together these three files add 91,412 bytes. The wheels turn from horizontal to vertical on landing. The doors are part of the textured shell, with no separate door meshes or interior, so they stay closed.

## Review

`zones-screens` covers wheel and hover approaches, touch and mouse hits, drag cancellation and the timed ritual. On the compact controls branch, the runner also captures the original Football and High Jump layouts from `a81143f` for comparison.

`menus-screens` covers spatial navigation, device-specific controls, controller changes and 320 px layouts. Its `metrics.json` counts HUD mutations and Gamepad API reads over 20 browser frames at the starting point and circuit grid. The live timer refreshes at most 20 times per second without changing the 90 Hz simulation or recorded lap times. With no controller, the game checks twice a second and responds immediately to connection events.

`discovery-screens` includes the five approaches, video cards and decoding metrics. `touch-screens` covers mobile steering, pedal layouts and the no-WebGL fallback. The browser checks follow the roads with a simulated stick and tap the projected circle with emulated touch.

The **Cordillera Drive** workflow serves the Pages subpath on the runner and exercises Chrome with Playwright and SwiftShader. Inspect `drive-screens` for the circuit, weather, turbo trails, storefronts, trials, touch layouts, fallback, automated accessibility findings and `metrics.json`. `readyMs` measures navigation to first render submission. Bytes are encoded response bodies served by the runner, not a production transfer estimate. Draw calls and triangles describe individual frames. The suspension checks feed the same physics loop simulated 30, 60, 90 and 144 Hz frame intervals on flat ground and slopes. These are not measured frame rates. Software rendering, simulated controller input and touch emulation do not replace physical controller, phone, listening and screen reader checks.
