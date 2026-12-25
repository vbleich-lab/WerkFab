# WerkFab

<a href="https://paypal.me/VitalijBleich"><img src="docs/media/kaffee-button.svg" alt="Buy me a coffee (PayPal)" height="48"></a>

**English** · [Deutsch](README.de.md)

**Free, open-source CAD/CAM for design and CNC machining – runs completely offline, in the browser or as an app for Windows, Linux and macOS.**

WerkFab is a parametric 3D CAD program with integrated CAM. Parts are designed with sketches and a feature timeline. From there you can build assemblies, drawings and renderings, and generate, simulate and check NC programs (G-code and Heidenhain Klartext) for CNC milling machines and lathes. Everything runs locally: no account, no cloud, no telemetry.

**[Try it in your browser](https://vbleich-lab.github.io/WerkFab/)** – the online demo is the complete program; nothing is uploaded, your work stays in your browser.

> [!CAUTION]
> **Every NC program must be verified before it runs on a machine for the first time – in a dry run on the machine (single block, reduced rapid, in the air or with a safe Z offset) or in an external NC simulator.** The simulation inside WerkFab does not replace this check. WerkFab is free software and comes with no warranty of any kind; there is no liability for damage to machines, tools, workpieces or people. See [Safety](#safety-always-simulate-nc-programs-first).

> **Status: Release Candidate 70 (v1.0.0-rc.70).** Feature complete for 1.0.

![Designing a part on the timeline, then toolpaths and a simulation with stock removal](docs/media/demo.gif)

*From sketch to finished part: design step by step, then toolpaths and simulation.*

![The design test part with every design step, then the milling test part with all milling strategies in the simulation](docs/media/testteile.gif)

*The test parts that ship as examples: the design test part uses every design step, the milling test part every milling strategy. A third one, the whole test part, holds everything in one project: every design step, a sketch with every constraint, an assembly with every joint, meshes with every mesh step, and four setups with all 55 operations (milling, 5 axes, turning with driven tools, 4th axis).*

---

## Screenshots

| Design | Sketch |
|---|---|
| ![Parametric 3D model with browser and timeline](docs/media/01-konstruktion.png) | ![Sketch with constraints and dimensions](docs/media/02-skizze.png) |
| **Manufacture: toolpaths** | **Simulation with stock removal** |
| ![Toolpaths for facing, pocket, drilling and contour](docs/media/03-fertigung.png) | ![Simulation of the milling operations](docs/media/04-simulation.png) |
| **Turning** | **Rendering** |
| ![Turned part with roughing, finishing, grooving and threading passes](docs/media/05-drehen.png) | ![Rendering in a photo studio](docs/media/06-rendern.png) |
| **Hole recognition** | **Trace image** |
| ![Holes of the model grouped by diameter and kind, with the operations and tools that will be created](docs/media/07-bohrungen.png) | ![A picture traced into lines, arcs and circles for a sketch, SVG or DXF](docs/media/08-nachzeichnen.png) |
| **Example: design test part** | **Example: milling test part** |
| ![A part that uses every design step: solids, surfaces, sheet metal, frames, patterns and text](docs/media/09-konstruktionstestteil.png) | ![A part with pockets, bosses, holes and 3D surfaces, and the toolpaths of all milling strategies](docs/media/10-fraestestteil.png) |
| **Simulation of the milling test part** | **Drawing** |
| ![Simulation of the milling test part with stock removal](docs/media/11-fraestestteil-simulation.png) | ![Drawing workspace: views of a part with dimensions, centre marks and a hole table](docs/media/14-zeichnung.png) |
| **Example: whole test part** | |
| ![One project with every design step, every joint, meshes and four setups with all operations](docs/media/15-gesamttestteil.png) | |
| **Start page** | **Display** |
| ![Start page with new design, examples and the recently used designs](docs/media/12-startseite.png) | ![The display window: appearance, body colour, surface, edge colour, camera and background](docs/media/13-anzeige.png) |

The interface is available in **28 languages**: English (US and UK), German, Chinese, French, Spanish, Italian, Portuguese (Brazil), Dutch, Polish, Turkish, Japanese, Korean, Russian, Czech, Danish, Finnish, Norwegian, Ukrainian, Croatian, Bosnian, Serbian, Georgian, Latvian, Malay, Galician, Arabic and Hebrew (the last two with a mirrored, right-to-left layout).

---

## Features

### Design (CAD)
- **Sketches** with line, rectangle (2 points, centre, 3 points), circle (centre, 2 points, 3 points), arcs (3 points, centre, tangent), slot, polygon, text and construction lines
- **Geometric constraint solver** with dimensions and constraints (tangent, concentric, equal … also on arcs)
- **Trim and extend**: constraints and dimensions are kept; trim also works on slots and rounded contours, and by swiping with the mouse button held down
- **Fillet, chamfer and offset** as click tools with a preview at the cursor
- **Trace image**: outlines (outer, inner or both) or the centre line of strokes from PNG, JPG, WebP, GIF, BMP or SVG – recognises straight lines, arcs, circles and sharp corners, can separate a picture by colours, and saves the result as SVG or DXF
- **Reference images** on the sketch plane, calibrated by two points and their real distance; SVG and DXF import into the open sketch
- **Project** faces, single edges, a body's silhouette and intersection curves – projected geometry follows the body when it changes
- **Move / copy, rotate and scale** with a preview, mirror and patterns; sketch palette (look at, slice, profiles)
- **Solids**: extrude, revolve, sweep, loft, pipe, coil, rib, press/pull, hole (also tapped), thread, fillet, chamfer, draft, shell, thicken, emboss (flat or wrapped on a cylinder), combine, split, scale
- **Patterns**: rectangular (also along construction axes), circular and along a path; mirror; hole patterns (grid, bolt circle) right in the hole feature
- **Direct editing**: delete face, replace face, offset face (also hole and pin diameters), align bodies by faces or edges
- **Fillet** with variable radius, control points and continuous along a chain of edges; **chamfer** with two distances or distance and angle; both also by picking faces
- **Extrude with taper angle**; moments of inertia in the body properties
- **Construction geometry**: planes (offset, at an angle, through 3 points, tangent), axes and points
- **Surfaces**: extrude, revolve, loft, patch, offset, stitch, trim, extend, fill
- **Sheet metal**: flanges, flange on flange (U hem, Z step, 180° hem), open or closed corners with corner relief (round or square), bend lines, beads, collars, louvres, embossing, flat pattern with bend table, nesting with a cutting program per sheet
- **Bend calculation** with a K-factor of your own or after DIN 6935 (from radius and thickness); the bend table exports as CSV for the press brake
- **Meshes and 3D printing**: offset, hollow, remesh and lay flat on a face; overhangs that need supports shown in red; send visible parts to the slicer as 3MF or STL
- **Parts catalogue**: standard parts (screws, nuts, washers, pins, keys, retaining rings, bearings, seals), round tubes, square and rectangular hollow sections, I-beams (IPE, IPN, HEA, HEB), channels (UPN, UPE), T sections, equal and unequal angles, flat, square and round bars – searchable by name, standard or dimension, with a drawn preview and the table of sizes
- **Configurations**: named sets of parameter values – one design, several variants
- **Timeline** with a cache: a change recomputes only the features it affects, step by step with a progress display

### Assemblies
- Joints: rigid, revolute, slider, cylindrical, ball and planar
- Joint origins, limits, contact stop, linked motion, motion study
- Collision check between bodies

### Drawings
- A workspace of its own next to design and manufacturing: the sheet takes the place of the 3D view, edges light up under the mouse
- Standard views, isometric view, sections (full, half and offset section; front and side view) and several detail views with their own dimensions; centre lines on shafts, bosses and holes
- Dimensions: horizontal, vertical, aligned, angle (three points or two edges), radius, jogged radius, diameter, linear diameter, chain, baseline, ordinate, arc length, chamfer, slope and taper, centre distance and smallest / largest distance of two circles, hole note, overall dimensions; arrange dimensions and dimension break
- Per dimension: prefix, decimals, own text, tolerance or fit, stacked deviations, limits, reference, theoretically exact and inspection dimension, second unit
- Centre marks, centre lines, pitch circles and edge extensions; notes with a leader, free text, item numbers, surface texture symbols, geometric tolerances with datums, welding symbols, thread and chamfer callouts
- Hole table, parts list with balloons, inspection plan, title block; line widths and arrowheads can be set
- Export as SVG, print or save as PDF

### Rendering
- Studio environments, exposure, ground shadow and reflection
- Progressive anti-aliasing, depth of field, PNG export
- Drag and drop appearances onto bodies

### Manufacture (CAM)
- **Setups** with stock (box, cylinder, rest material from the previous setup), work origin, fixtures and 3+2 tilting
- **2D milling**: face, contour and pocket (both also for the rest material of a larger cutter only, with dogbone / T-bone corner relief), 2D adaptive, slot (also trochoidal), engrave, chamfer / deburr, drilling, thread milling (internal and external, several radial passes), bore milling, probing
- **Hole recognition**: finds all holes along the tool axis and creates spot drilling, drilling, tapping or thread milling, counterbores and chamfers in one go, including missing tools
- **3D milling**: adaptive roughing, plunge roughing, parallel, contour (Z levels), spiral, radial, morph, geodesic, scallop, flats, rest material against a reference tool and more; bull-nose cutters are computed with their real shape
- **Manual NC** (comment, stop, dwell, message, pass-through code), **toolpath patterns** (grid, circular, mirrored), feed reduction in corners, reordering of operations to save tool changes
- **4-axis simultaneous**: rotary (helix / lines), 4-axis roughing, wrapping sketches onto the cylinder
- **Turning**: facing, roughing / finishing (with nose radius compensation), grooving, threading, parting, drilling on the axis, boring, internal grooves and internal threads; with live tools and C axis: drilling (axial on a bolt circle, radial as a cross hole), keyways, wrench flats (two flats, square, hexagon), free sketch contours on the face or wrapped around the diameter, and pockets in the face
- **Tool library** with a cutting data calculator, material presets, tool life and holder display; setup sheet with a tool list as CSV
- **Simulation** with stock removal (also on cylindrical stock), comparison with the finished part (rest / too deep), machining time per setup
- **NC editor** with backplot, search and editing; the **NC check** detects collisions of holder, shank and rapid moves, contact with fixtures and table, axis limits and syntax errors (Heidenhain)
- **Post processors**: Heidenhain Klartext (incl. APPR/DEP, cycles 2xx, hole patterns 220/221), Fanuc, Sinumerik, Okuma (milling / turning), LinuxCNC, GRBL and more. Your own post processors can be adapted in the built-in editor with a live preview.
- **Control cycles** instead of computed paths: drilling and pocket cycles, studs, bolt circles and grids, turning roughing cycle and threading cycle

### User interface
- **Languages**: 28 – English (US and UK), German, Chinese, French, Spanish, Italian, Portuguese (Brazil), Dutch, Polish, Turkish, Japanese, Korean, Russian, Czech, Danish, Finnish, Norwegian, Ukrainian, Croatian, Bosnian, Serbian, Georgian, Latvian, Malay, Galician, Arabic and Hebrew (Preferences → Units and value display → Language; “System” follows the language of the browser or operating system). Everything except German, English and Chinese is a machine translation that no native speaker has reviewed yet – corrections are welcome
- **Look**: ten designs (light, dark, high contrast), accent colour of your choice, icon colour and size, density, corner shape, font, window opacity, interface size, and named profiles of all preferences
- **Updates**: the program looks for a new version on GitHub at start. The installed Windows app and the Linux AppImage download and install it on request; the portable Windows folder, macOS and the browser version show a note with the download page. This look-up is the only connection WerkFab makes to the net by itself, and it can be switched off (Preferences → General → Updates).
- **AI agents**: the desktop app can open a local port that speaks the Model Context Protocol (MCP) – Preferences → AI agents shows the address, the key and the command to connect. An agent reads and changes the open design, inserts catalogue parts, adds tools and machining operations, outputs the NC program (a draft to verify) and has it checked for collisions and for cuts into the finished part, runs the material removal simulation and gets its picture with the comparison against the part, places bodies, adds and moves joints and sees which bodies run into each other, asks for bodies, volumes and errors, gets a picture of the view and exports STEP or STL. Off by default, this computer only, key required; no access to files or settings. The same commands run from a JSON script (File → Run command script)
- **Python scripts and add-ins**: Python runs inside the program (Pyodide, nothing to install). Scripts and add-ins written for the Python API of Autodesk Fusion (`adsk.core`, `adsk.fusion`) run in many cases unchanged – sketches, extrude, revolve, hole, fillet, chamfer, shell, patterns, mirror, parameters, and commands with their own dialog inputs and toolbar buttons. Values in centimetres and radians as in the original; one run is one undo step
- Marking menu (right click), ViewCube, keyboard shortcuts (e.g. Q press/pull, F fillet, M move, I measure, X construction line)
- Several documents in tabs, versions on save; import of STEP, IGES, STL, OBJ and DXF, export of STEP, IGES, STL and glTF, assemblies with their joints as a robot description (URDF, SDF or MJCF with meshes, masses and inertia), tool libraries and post processors (.cps)

---

## Getting started

All downloads are on the [Releases](../../releases) page.

| System | File | How to start |
|---|---|---|
| Windows | `WerkFab-<version>-windows-x64-setup.exe` | Run the installer. It installs for the current user, adds a start menu and desktop entry and an uninstaller. WerkFab is then offered under “Open with” for STEP, IGES, STL, OBJ, 3MF and PLY files and can be chosen as their default program. |
| Windows, without installing | `WerkFab-<version>-windows-x64-portable.zip` | Unpack and start `WerkFab.exe`. |
| Linux | `WerkFab-<version>-linux-x86_64.AppImage` | Make it executable (`chmod +x WerkFab-*.AppImage`) and start it. Or unpack the `.tar.gz` and start `werkfab`. |
| macOS (Apple silicon) | `WerkFab-<version>-macos-arm64.dmg` | Open the image and drag WerkFab to Applications. |
| macOS (Intel) | `WerkFab-<version>-macos-x64.dmg` | Same. |
| Any system, in the browser | `WerkFab-<version>-browser.zip` | See below. |

The apps are not signed with a paid certificate. Windows SmartScreen may warn on the first start ("More info" → "Run anyway"). macOS refuses the first start by double click: right-click the app → "Open", or allow it under System Settings → Privacy & Security; if macOS says the app is damaged, run `xattr -dr com.apple.quarantine /Applications/WerkFab.app` once. The Linux and macOS builds are built automatically; each release starts them once on GitHub's machines and checks that the interface comes up, but nobody has worked with them by hand.

### Browser version (works offline)
Download `WerkFab-<version>-browser.zip` and unpack it. Start a local web server in that folder, for example:

```bash
python -m http.server 8765
```

and open `http://localhost:8765`. After the first load the app also works without a network (service worker). More notes are in `LIESMICH.txt` inside the archive.

### From source
Requirements: [Node.js](https://nodejs.org) 18 or newer. For the browser variant also Python 3 (or any other static web server).

```bash
npm install
```

```bash
npm start
```

starts the Electron app. Alternatively `start.bat` starts a local web server and opens WerkFab in the browser.

---

## Safety: always simulate NC programs first

WerkFab writes programs that move real machines. A wrong program can destroy tools, fixtures, the spindle and the machine, and it can injure people.

- **Check every program before its first run:** on the machine in a dry run (single block, reduced feed and rapid, first in the air) **or in an external NC simulator** or the graphic simulation of the control.
- The simulation and the NC check in WerkFab work on the toolpaths WerkFab itself has computed. They know nothing about your control, its parameters or your machine, and they do not replace the check at the machine.
- The post processors are tested against the programming rules of the controls, **but they have not run on real machines**. M codes, tool changes, tilting, cycles and the C axis depend on the machine and must be adapted to yours.
- Work origin, tool lengths, fixtures and travel limits are the operator's responsibility.
- WerkFab is provided without any warranty (GPL-3.0, sections 15 and 16). You use it at your own risk.
- **Liability (German law):** WerkFab is given away free of charge. As far as the law allows, the author is liable only for intent and gross negligence (as for a gift, §§ 521, 523, 524 BGB); any further liability is excluded.

---

## Building

| Command | Result |
|---|---|
| `npm run build` or `build-exe.bat` | Windows app (folder) in `dist/WerkFab-win32-x64` |
| `npm run dist:win` / `dist:linux` / `dist:mac` | Installer or app package in `dist/installers` (Windows setup, Linux AppImage and tar.gz, macOS dmg – each on its own system) |
| `npm run build:web` or `build-web.bat` | Browser version in `dist/WerkFab-Browser` (+ ZIP via the .bat) |
| `npm run build:kernel` | Rust kernel to WebAssembly (`vendor/werkfab-kernel`), needs Rust + `wasm32-unknown-unknown` |

## Tests

All tests at once:

```bash
npm test
```

| Command | Checks |
|---|---|
| `npm run test:trim` | Sketch: trim and extend |
| `npm run test:sketch` | Sketch tools (rectangles, circles, arcs, offset) |
| `npm run test:solver` | Constraints and dimensions on arcs |
| `npm run test:kernel` | Rust kernel (WebAssembly) |
| `npm run test:cam` | Every milling strategy on a test part of exactly known shape: no gouging of the part or the stock to leave (tolerance 0.02 mm finishing, 0.04 mm roughing); every post processor (valid values, program frame, positions read back = toolpath); all turning operations and lathe posts, insert against contour, roughing / finishing cycles G71/G70 and G85/G87; hole patterns and drilling order |
| `npm run test:hh` | Heidenhain Klartext: one program with all cycles, APPR/DEP, helices, probing cycle and a tilted setup in six option combinations, checked block by block against the Klartext rules and the state of the control |
| `npm run test:iso` | G-code for Fanuc/ISO, Okuma OSP-M, LinuxCNC, GRBL and Sinumerik: the same program in five option combinations, checked block by block (length offset, spindle, feed, cycles, arcs) |
| `npm run test:lathe` | Lathe programs for Fanuc, Okuma and LinuxCNC: all operations as paths and as cycles, checked block by block (tool change away from the part, spindle, C axis, cycles with a contour) |
| `npm run test:drawing` | Drawing: dimensions, angles, notes, detail views and sections in the generated SVG |
| `npm run test:update` | Updates: comparing version numbers, choosing the newest release |
| `npm run test:all` | The whole test part: it must contain every design step, sketch constraint, joint, mesh step and CAM operation the app has, with sound references; every lathe operation must give a path |
| `npm run smoke -- <executable>` | Starts a packaged desktop app and checks that the interface comes up (runs in the release workflow on Windows, Linux and macOS) |
| `npm run test:i18n` | Languages: every dictionary against the texts of the source (placeholders, line breaks), and the translation at run time |

The tests run without a browser in Node.js, and automatically on GitHub with every push.

### Translations

The interface is written in German; the other languages are dictionaries in `js/lang/`. `node tools/i18n-extract.mjs` collects the German texts from the source, `node tools/i18n-extract.mjs --missing en` lists what has no translation yet, and `node tools/i18n-build.mjs merge` builds the dictionaries from the work files in `tools/i18n/`. Corrections go into `tools/i18n/fix-<language>.json`. Improvements by native speakers are very welcome.

### Publishing a new version

1. Set the version in `package.json` (e.g. `1.0.0`) and add to `CHANGELOG.md`.
2. Commit, tag and push:

```bash
git tag v1.0.0
```

```bash
git push origin main --tags
```

The **Release** workflow (`.github/workflows/release.yml`) tests and builds the packages for Windows, Linux and macOS and the browser version, and attaches them to the GitHub release. Tags with a hyphen (e.g. `v1.0.0-rc.2`) become pre-releases. The tests also run on every push to `main` (`.github/workflows/ci.yml`).

---

## Project layout

| Folder | Content |
|---|---|
| `js/` | The application (ES modules, no bundler): model, sketch, solver, CAM, simulation, post processors, user interface |
| `js/lang/` | Translations of the interface |
| `css/`, `icons/` | Styles and icons |
| `electron/` | Shell of the desktop apps (Windows, Linux, macOS) |
| `vendor/` | Bundled libraries (OpenCascade/replicad, three.js, Clipper, opentype.js …) |
| `rust/werkfab-kernel/` | Experimental geometry kernel of its own in Rust (truck), built to WebAssembly |
| `tools/` | Build and test scripts |

By default WerkFab computes with **OpenCascade** (through replicad / WebAssembly). The Rust kernel is an experimental alternative that can be switched on through the kernel interface.

---

## Known limits

- The Okuma syntax (milling and turning, incl. the G85/G81 cycles) was written from general knowledge and has not been checked on a real control.
- No simultaneous 5-axis milling. Supported are 3+2 (tilted setups) and 4-axis simultaneous around the A axis.
- Live tools on the lathe: drilling, keyways, flats and sketch contours on the face and around the diameter; no Y axis, pockets on the face only. Polar and cylindrical interpolation (G12.1, G7.1) in the Fanuc post only, otherwise short X/C steps or Z/C without interpolation. The simulation shows these contours as ribbons, not as stock removal. The M codes for the C axis and the tool spindle depend on the machine and must be checked in the post processor. The NC check does not test live tool operations against the stock.
- No freeform / T-spline modelling.
- Python scripts: a subset of the `adsk` interface. Sketch dimensions and constraints are ignored, selection inputs and HTML palettes are not supported, edges are found by their midpoint (a script that changes the topology before it picks edges may pick other ones), and CAM functions are missing.
- Large 3D strategies (adaptive 3D, geodesic) need several seconds of computing time, depending on the part.
- Translations: the interface is written in German. In the other languages a few composed messages can remain German; comments in the NC program are always German. The changelog is in German.

---

## License

WerkFab is licensed under the **GNU General Public License v3.0 or later**, see [LICENSE](LICENSE).

**Forks are welcome.** You may fork this repository, change the program and use your version privately – at home or in your own workshop or company – without asking and without publishing anything. The conditions of the license apply only when you pass your version on to others: then it must stay under the GPL and its source code must be available to those who receive it.

Bundled libraries come under their own licenses, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); the license texts are in [`licenses/`](licenses).

Names of controls, machines and other software (Heidenhain, Fanuc, Sinumerik, Okuma, LinuxCNC, GRBL, Autodesk Fusion and others) are trademarks of their owners. They are used only to say what WerkFab's output and import functions are meant for; WerkFab is not affiliated with or endorsed by any of them.

---

## Support

WerkFab is free and made in my spare time. If the program helps you, I am happy about a coffee:

<a href="https://paypal.me/VitalijBleich"><img src="docs/media/kaffee-button.svg" alt="Buy me a coffee (PayPal)" height="48"></a>
