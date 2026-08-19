# ch-pathfinding

An interactive grid pathfinding visualization built with TypeScript and Vite.

The app loads map images together with walkability masks, converts each mask into a navigation grid, and uses the A* algorithm to find a route between two selected points. The original map and the generated graph are shown side by side, including the raw route and a simplified waypoint path.

## Features

- Select from the available map zones.
- Click a map or graph to choose a start point and an end point.
- Find routes across walkable grid cells with diagonal movement and corner-cutting prevention.
- Snap points near blocked cells to the nearest walkable cell.
- Simplify the computed route using line-of-sight checks.
- Deploy the production build to GitHub Pages.

## Requirements

- Node.js 24 or newer
- npm

## Getting started

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173/`.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Type-check and create the production build in `dist/`. |
| `npm run preview` | Serve the production build locally. |

## Project structure

```text
public/assets/       Map and walkability mask images
src/main.ts          UI state, canvas rendering, and user interaction
src/nav/NavGrid.ts   Image-mask to navigation-grid conversion
src/nav/AStarPathfinder.ts  A* search and route simplification
src/style.css        Application styles
index.html           Page markup and metadata
```

Each zone uses two files in `public/assets/`:

- `<zone>_map.png` for the displayed map.
- `<zone>_map_mask.png` for determining walkable grid cells.

## Deployment

The workflow in `.github/workflows/deploy.yml` builds the app and publishes `dist/` to GitHub Pages when changes are pushed to `main` or `master`. It can also be started manually with `workflow_dispatch`.
