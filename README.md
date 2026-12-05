# Campus 3D — Vasantdada Patil College Architecture Explorer

An interactive, high-performance **3D architectural blueprint & multi-floor campus explorer** built with **TypeScript**, **Three.js**, and **Vite**, modeled from the Ground + 6 Upper Floors architectural plan (`plan/AICTE Architect Plan.pdf`) for **Vasantdada Patil Pratishthan's College of Engineering & Visual Arts**.

---

## Features

- **Full G+6 Multi-Wing 3D Model (`GF` – `6F`)**
  - Accurately models **B' Wing (West Block)**, the **32° Central Diagonal Spine**, **SW Courtyard Wing** (with 6th-floor terrace setback), **Central Lift & Main Staircase Core**, **A' Wing (East Block)** with its 10 ft wide passage, and the **Open-To-Sky Courtyard**.
  - Includes site infrastructure from the Ground Floor plan: **Generator & Pump Yard**, entry ramp, Ground Floor entrance canopy & steps, perimeter walkways, **Campus Parking & Entry Plaza**, South access road, and instanced trees.
- **Intact Building & Floor Cutaway Modes**
  - **Building: Intact** (default) keeps all 7 floors, ceilings, structural concrete drop beams, LED ceiling light panels, columns, and roof intact in both **Orbit / Drone** and **Walk Inside** modes.
  - **Building: Cutaway** (`C` key) slices away upper floors in Orbit / Drone mode to inspect any floor plan (`GF` through `6F`) from above.
- **Structurally Sound Dog-Leg Staircases & Lifts**
  - Real stairwell and lift-shaft slab cutouts (`1F`–`6F`) connecting floors vertically.
  - 2-flight switchback **dog-leg staircases** with mid-floor landings (`+1.9 m`), balustrades, and safety guardrails across the Main Central, NW, and SW stair cores.
- **Detailed Room Interiors**
  - **Classrooms & Seminar Halls**: Teaching dais, teacher desk, wall-mounted chalkboard on solid partition walls, and instanced student desk-and-bench rows.
  - **Laboratories & Computer Centers**: Lab workbenches with monitor/equipment blocks.
  - **Drawing Halls & Art Studios**: Slanted drafting tables and studio workbenches.
  - **Libraries (`113` & `616`)**: Multi-tier bookshelves and reading tables.
  - **Architectural Trim**: Door jambs with ajar door leaves, window sills, vertical mullions, and exterior concrete sun-breaker *chajjas*.
- **Smooth Navigation & HUD**
  - **Orbit / Drone Mode**: Left-drag rotate, right-drag pan, scroll zoom, `WASD`/Arrow glide, `Q`/`E` altitude, and click-to-focus on rooms, labels, or the minimap.
  - **Walk Inside Mode**: First-person walkthrough (`WASD` move, `Shift` sprint, click/drag to look), exact 2D capsule wall collisions (angled walls & doorways), automatic stair ascent on the Main Central Staircase, and `[F]` / `Shift+F` floor transit at stairs and central lifts.
  - **Campus Directory**: Live search across all rooms and landmarks (`001`–`616`).
  - **Site Minimap & Themes**: Interactive clickable 2D minimap, toggleable **Blueprint** / **Dark CAD** themes, toggleable 3D room labels (`L`), and live FPS / frame-time readout.

---

## Tech Stack

- **Three.js** — WebGL 3D rendering (`BufferGeometryUtils.mergeGeometries`, `InstancedMesh`, static shadow maps)
- **TypeScript** — Strict typed scene & geometry modules
- **Vite** — Fast dev server and production bundler

---

## Project Structure

```text
├── index.html                  # HUD layout, floor nav, directory & minimap canvas
├── package.json                # Scripts and dependencies
├── tsconfig.json               # TypeScript compiler configuration
├── plan/
│   └── AICTE Architect Plan.pdf # Source G+6 architectural floor plans & area schedule
└── src/
    ├── main.ts                 # Renderer, camera, Orbit/Walk controls, collision & HUD logic
    ├── campusBuilder.ts        # 3D scene assembly, slabs, ceilings, stairs, furniture & themes
    ├── campusData.ts           # G+6 room directory, slab polygons/holes & wall segments
    ├── geometryBuilder.ts      # Merged walls, door frames, window mullions & capsule colliders
    ├── types.ts                # Shared TypeScript interfaces
    ├── style.css               # Blueprint & Dark CAD HUD styling
    └── vite-env.d.ts           # Vite client type declarations
```

---

## Running Locally

### Prerequisites
- **Node.js** (v18+ recommended; tested with v24.14.1)
- **npm** (v9+ recommended)

### 1. Clone the repository
```bash
git clone https://github.com/nandvilkararyan/campus3D.git
cd campus3D
```

### 2. Install dependencies
```bash
npm install
```

### 3. Start the local development server
```bash
npm run dev
```
Open the URL shown in the terminal (by default `http://localhost:5173/`).

### 4. Type-check and build for production (optional)
```bash
npm run build
npm run preview
```

---

## Controls Reference

| Action | Orbit / Drone Mode | Walk Inside Mode |
| --- | --- | --- |
| Move / Pan | `WASD` / Arrows glide, Right-drag pan | `WASD` / Arrows walk |
| Look / Rotate | Left-drag orbit | Click canvas or drag to look |
| Altitude / Speed | `Q` / `E` altitude, `Shift` fast glide | `Shift` sprint |
| Switch Floors | Click `GF`–`6F` / `ALL`, or keys `G`, `1`–`6`, `0` | Keys `G`, `1`–`6`, or walk up Main Stairs / `[F]` at Stairs & Lifts (`Shift+F` down) |
| Building Shell | `C` or **Building: Intact / Cutaway** button | Always intact (ceilings & upper floors visible) |
| Labels & Reset | `L` toggle labels, `R` reset camera | `L` toggle labels, `R` reset position, `Esc` unlock pointer |
