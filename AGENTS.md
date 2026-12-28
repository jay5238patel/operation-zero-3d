# Operation Zero 3D — Agent & Project Rules

## Project Goal
GTA/BGMI-style 3D open-world realistic spy training & undercover game running smoothly on mobile Chrome.

Tech stack: **Vite + Vanilla TypeScript + Three.js** (zero heavy UI frameworks).

## Anti-Glitch Rule
1. **Strictly modular folder structure** under `src/`:
   - `src/core` — Renderer, scene, camera lifecycle, game loop, resize, shared core utilities
   - `src/player` — Player controller, physics/movement, state
   - `src/camera` — BGMI/GTA-style third-person orbit/follow camera & touch look
   - `src/memory` — Persistent character memory, stats, inventory, and save system
   - `src/world` — Terrain, environments, lighting, props, sky, world streaming
   - `src/npcs` — NPC routines, real-calendar scheduling, AI behaviors
   - `src/training` — Stealth drills, flying school, RAW exams, undercover missions
   - `src/ui` — Lightweight mobile-friendly DOM overlays, HUD, virtual controls
2. **One responsibility per file**: Every TypeScript file must focus on ONE clear responsibility and stay **under 250 lines**.
3. **Protect completed modules**: Never modify completed modules unless explicitly instructed by the user. Build new features in new modules and wire them cleanly from the entry point.
4. **Mobile-first performance**: Cap renderer `pixelRatio` at `1.5`, avoid unnecessary allocations inside the animation loop, and prefer simple, well-lit geometry and lightweight DOM overlays.

## Testing Rule
Before pushing any commit:
1. Run `npm run build` and confirm **zero TypeScript or bundler errors**.
2. Start the dev server and verify the live app in the built-in browser with **zero console or WebGL errors**.
3. Confirm responsive layout / clean resize handling and verify all new modules respect the 250-line limit.

## 12-Piece Roadmap
1. **Engine** — WebGL renderer (capped pixelRatio 1.5), camera, resize handler, delta-time loop, lit test ground, DebugHUD *(Complete after Piece 1 commit)*
2. **BGMI/GTA Controls & Camera** — Virtual joystick, touch-drag look, third-person follow camera, player movement *(Complete after Piece 2 commit)*
3. **Character Memory/Save** — Local persistence, player profile, skill progression, checkpoint/save system *(Complete after Piece 3 commit)*
4. **Zero-Money Survival** — Stamina, hunger, cash-free survival loop, basic world interactions *(Complete after Piece 4 commit)*
5. **BGMI Tactical HUD, Mini-Map & Customizer** — Health/Boost bar, icon-only SVG action controls, live Mini-Map & full tactical map, drag-and-drop button layout customizer (On-Foot, Car, Aeroplane profiles) *(Complete after Piece 5 commit)*
6. **Real-Calendar NPCs** — Time-of-day / calendar-driven NPC schedules and state machines *(Complete after Piece 6 commit)*
6.5. **BGMI Controls, HUD Fixes & Realistic 3D Visuals** — Authentic translucent BGMI controls with Auto-Sprint Lock, landscape overlap fix, grounded fading entrance signs, high-contrast HP bar, ACES/sky dome/fog atmosphere, procedural CanvasTextures, smooth articulated player/NPC humanoids, and upgraded TownDistrict *(Complete after Piece 6.5 commit)*
6.6. **Stabilization, High FPS & Enterable Buildings** — Mobile DPR cap (`1.0x`) + Smooth/Sharp Graphics toggle, `MeshLambertMaterial` conversion, `BasicShadowMap` (512×512) + flat contact shadows, unobstructed right-thumb swipe zone (top-bar `LOGBOOK`/`⚙`, centered prompts, `pointer-events: none`), visible white HP bar fill, circular tap glow, stricter Sprint Lock (`>=55px`, `1.45x`, `150ms`), full prop colliders (fountain/benches/lamps/stalls), NPC pathing & shoulder fixes, clean asphalt road intersections & curbs, enterable Residential Safe House #1 & Office Complex (hinged doors + working-hours lock), and indoor camera pullback *(Complete after Piece 6.6 commit)*
6.7. **Visible HP Bar, Smooth AA Graphics, Indoor Z-Fighting & HUD Polish** — In-flow white/amber/pulsing-red HP bar fill, camera `near = 0.35` with solid raised interior floor slabs (`y = 0.09`) & rugs (`y = 0.13`), 45° diagonal Sprint Lock clear of Landscape SurvivalHUD, slim centered Portrait `STAND / NOISE` pill, bright warm-white Office Complex interior walls/ceiling lighting with indoor desk-routed NPCs, **Balanced** default graphics preset (`antialias: true`, `1.25x` DPR, `PCFSoftShadowMap` 512px) with `Smooth 60FPS / Balanced / Sharp` selector persisted safely in MemoryStore, and station rings cleared off road curbs *(Complete after Piece 6.7 commit)*
7. **Drivable Car, Motorbike, Driving School & Piece 6.7 Polish Fixes** — Crisp white HP bar fill, indoor Office camera bounds clamping, Spy Watch `SIM`/`REAL` mode badge, NE Roadside Driving Yard, `MeshLambertMaterial` Tactical Sedan Car & Street Motorbike (night headlights, red brake/reverse lights, steering/spinning wheels, bike lean), engine/gears/handbrake/horn physics & full prop/tree/vehicle collisions, `VehicleControlsUI` bound to `car` layout profile + dashboard, 3-lesson Realistic Driving School (Guided + Exam) persisted under `"Vehicle Driving"` with safe save migration, MiniMap/FullMap markers *(Complete after Piece 7 commit)*
7.1. **Action Chase Driving Camera, Indoor Sleeping NPCs & Vehicle HUD Polish** — BGMI/Asphalt 8 auto-aligning chase camera (`VehicleChaseCamera.ts` + `CameraCollision.ts`, rear taillight snap on entry, dynamic 60°→74° FOV, accel pull-back, turn sway, 1.2s recenter after manual drag, reverse framing), all 4 residential houses enterable with hinged doors, elevated `y = 0.09` interior floor slabs & beds/cots (`ResidentialInteriors.ts`), indoor doorway routing with flat-lying `"Sleeping at Home"` NPCs (22:00–07:00) & 07:00 exit, Landscape `844x390` `EXIT`/vehicle button clearance below Mini-Map (`≥67px` gap) with safe save migration & `DRIVING`/`RIDING` stance status, bulletproof self-contained bright white HP bar fill (`color-scheme: dark; forced-color-adjust: none`), and DebugHUD milestone `"Piece 7.1: Action Cam & Homes Ready"` *(Complete after Piece 7.1 commit)*
7.2. **Collision/Crouch/Door Fixes, House Lamps & Nameplates, Bench Sitting & Full BGMI HUD Customizer** — Realistic BGMI tactical crouch pose (`~22°` forward lean, staggered grounded legs, bent ready arms), solid NPC cylinder colliders for player sliding and vehicle stop/nudge (`VehicleNpcCollision.ts`, skipping sleeping NPCs), solid rotated door slab OBB colliders (closed & swung-open) with `1.8s` NPC auto-close (`DoorCollisionHelper.ts`), residential ceiling pendant lamps (`#fff2c2` bulb) with one shared dynamic `THREE.PointLight` + self-lit night-readable Door Nameplates raised above porch canopies (`y = 3.22`, `HouseDetailsHelper.ts`), sleeping NPC cyan ring hidden, Public Park bench seat slots with hinged seated NPC pose (`ParkBenchSlots.ts`), sprint highlight cleared when idle, culled outdoor office `PointLight` & upgraded Sedan glowing tail lights/trim/windshield contrast, relocated `USE` button up-left of `AIM`, 5-tab BGMI HUD & Username customizer (`On-Foot`, `HUD`, `Car`, `Aeroplane`, `Profile`) with separate Portrait/Landscape drag/scale/opacity + FPS box toggle + permanent Agent Codename persisted in IndexedDB, Portrait toast & vehicle dashboard clearance fixes, and DebugHUD milestone `"Piece 7.2: Polish & Full Customizer"` *(Complete after Piece 7.2 commit)*
8. **Realistic Flying School** — Aeroplane, aircraft physics, HUD instruments, runway takeoff/landing lessons
9. **Stealth Training** — Crouch/sneak, line-of-sight cones, noise/alert detection, training drills
10. **RAW Exams** — Multi-stage intelligence/aptitude/field exams and grading
11. **Border & Undercover Ops** — Disguise/cover mechanics, border patrol evasion, mission objectives
12. **Full BGMI-Style Visuals, Rigged 3D (.glb) Characters/Vehicles/Buildings, Lighting & Audio Overhaul** — Final visual polish replacing placeholder geometry with rigged `.glb` 3D models, PBR materials, upgraded lighting, spatial ambient & SFX audio
