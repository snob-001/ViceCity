# Skyframe Nairobi · Version 6

A scrollable city guide built in React, Vite, GSAP and Three.js. **3D city** starts beside KICC and takes you through 42 stops across Nairobi. **Skyline** opens the photographic tour. **KICC photos** shows original full-frame media.

## Run locally

1. Install [Node.js](https://nodejs.org/) 24 LTS or Node 22.12 or later in the 22.x line.
2. Clone this repository or extract the ZIP into its own folder. Open a terminal there, beside `package.json`. On Windows you can use Command Prompt.
3. Install the locked dependencies and start Vite.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) or the address printed by Vite. The first install needs internet. All media, map geometry, fonts and runtime dependencies for the built-in experience are local. The standard tour needs no API key.

## Fly between the buildings

The **3D city** view now starts at the height of the towers. Scroll to travel between neighbourhoods or use Play. Search for Britam Tower, Prism Tower, GTC, Westlands or any of the stops. Drag sideways during the flight to turn around the current point. **Explore** lets you pan and zoom. **Fly** rejoins the nearest stop. **Full city** is the optional overhead view. Tap a location to descend. Select **3D city** again to restart at KICC. [Open the photo tour](http://localhost:5173/#skyline) for the separate photographic view.

With WebGL 2, Three.js streams the local building meshes, lights and street surfaces around the camera. KICC, Prism, Times and Britam use the detailed tower geometry. When WebGL 2 is unavailable, a perspective Canvas renderer draws the flight and a matching pre-rendered view appears at each of the 42 stops. A stationary fallback frame shows still traffic. Activate **Construction** to display tagged sites or **Sample rents** for property pins. Both controls start off to keep building façades clear.

Optional rebuild of the district views after geometry or camera changes requires Node, Python, Pillow, ModernGL and an EGL implementation. Run `python3 tools/atlas/render-flight.py` after `npm ci`. This writes `public/districts/`. Pass a zero-based stop number to render only that stop. No rendering tools are needed to run the app.

## Satellite imagery and video

Open **3D city → Full city** to see Nairobi from above. The satellite button on the right switches between the Sentinel-2 ground image and the street plan. The 12 August 2026 satellite image has a ground resolution of about 10 metres per pixel. Use it for the city and neighbourhood views. At street scale, the app draws roads and buildings using mapped outlines. Surfaces and most heights are estimates. Real-time vehicle feeds and photographic building façades are outside this dataset.

Open **KICC photos → Open video** and choose a local MP4 or WebM file. Move the mouse wheel or swipe vertically over the video to scrub forward and backward. The native controls also support playback and seeking. Use the gallery arrows or thumbnails to change views. The selection is temporary and stays on your device. To permanently include a clip, copy it into `src/media/` as an MP4 and restart Vite. It appears as a play thumbnail. For smooth seeking, use frequent keyframes when exporting.

## Explore Nairobi

Open [the city directly](http://localhost:5173/#city) after starting Vite. The street and building layers work without a Maps API key. A current browser with Canvas 2D and DecompressionStream is required.

- **Fly** starts at KICC. Scroll, swipe vertically, play or drag the timeline through 42 locations. Try Westlands, Runda, Kasarani, Ruai, Kamulu, JKIA, Nairobi National Park and Karen. The camera moves continuously between stops. Previous and next select adjacent stops.
- **Explore** lets you pan off the route. Drag to move the map, scroll or pinch to zoom, and Shift-drag or right-drag to orbit. A and D rotate. T cycles the tilt. Arrow keys pan, Page Up and Page Down change stops. Select **Join tour here** to pick up the nearest part of the route.
- **Full city** fits the county. Tap a location to zoom in. On desktop, the small overview also accepts clicks. Use search for 6,126 indexed place, building, area and road names plus the flight stops. A long road is represented by one of its mapped sections.
- Select a building or road for more detail. **Construction** highlights mapped work sites in orange. Use **Nearest site** to jump to one. A crane is an illustrative symbol. Site status is a map tag from the snapshot and may be out of date.
- **Tower tour** at selected central stops opens the detailed Three.js tour with close-up cameras. On WebGL 2, pick a mapped building, drag to orbit, or press A and D. KICC also offers a rooftop view. **City map** returns to the county. This smaller scene and its pre-rendered fallback are separate from the county viewer.
- **Skyline** includes 21 photographs. Four KICC originals are marked with gold dots at positions 05, 06, 09 and 11. The 17 other images are credited in [ASSETS.md](ASSETS.md). Choose a photo and **Explore in 3D** to visit the corresponding district. Use Day, Dusk or Night at Britam Tower. All map links on the photos provide geographic context, rather than exact camera poses.
- **Units to let** includes 24 sample apartments and offices. Select a price marker, filter by area, unit type or monthly budget, save a favourite, browse interiors, and choose **View area in 3D**. **Units nearby** sorts examples by straight-line distance. Markers are approximate demonstration coordinates. Replace the inventory in `src/listings.js` and the images in `public/rooms/` before marketing any property. Saved IDs stay in this browser under `skyframe-saved-v1`.

## Add more of your photographs

The supplied WhatsApp archive contains four JPEG files and no film. Extract any additional authorised KICC photos into `src/media/` as JPG, JPEG, WebP or PNG files. MP4s can go there too. Restart Vite or rebuild. Photos are appended to both Skyline and KICC photos, and videos appear in KICC photos. For phone videos, export an H.264 MP4 compatible with your browser. Use `src/places.js` for specific landmarks, directions, captions and credits. The included MP4 files under `public/flights/` are pre-rendered model transitions.

## Optional Google Maps 3D

The standard build opens external Google Maps links in a new tab. The built-in satellite layer is independent. Configuring the key below changes the main landmark links into a full-screen Maps JavaScript API viewer. It loads only when selected. Scroll or use Page Up and Page Down to fly along the 42-stop flight and additional photo and landmark viewpoints. Drag within the map, use the dropdown for a direct jump, and press Escape to return to Skyframe.

1. Follow [Google’s Maps JavaScript API setup](https://developers.google.com/maps/documentation/javascript/get-api-key). For production, enable billing and the **Maps JavaScript API** on a Google Cloud project. Review Maps pricing and quotas.
2. Create a browser key with website restrictions. Authorize the exact origins you use, for example `http://localhost:5173/*` and `http://127.0.0.1:5173/*`. Include your preview port or production domain when appropriate. Restrict API access to the Maps JavaScript API. Keep production and development keys separate.
3. Copy `.env.example` to `.env.local` beside `package.json`. Set this one line, replacing the placeholder locally.

```dotenv
VITE_GOOGLE_MAPS_API_KEY=YOUR_RESTRICTED_BROWSER_KEY
```

4. Restart Vite, or rebuild for production. Use a landmark pin in Skyline, or the map arrow next to the location controls in the desktop city flight. Leave the value blank to restore external satellite links.

Vite embeds browser keys into the JavaScript bundle. Keep `.env.local` out of Git and never use a server credential. The Google viewer requires internet, WebGL 2 and permission for the current origin. If the viewer fails, check those settings and the browser console. This ZIP contains no Google key or Google imagery.

Google’s [3D surface coverage](https://developers.google.com/maps/documentation/javascript/3d/coverage) varies by location. Check KICC in Nairobi before promising photorealistic buildings. A successful map load can show terrain with flat imagery. Google’s [camera examples](https://developers.google.com/maps/documentation/javascript/examples/3d/move-camera) describe the flight API. The supplied tests use a mock for that API. Live Google imagery and key authorization require separate verification.

## Coverage and limits

The city layer uses the Nairobi County boundary from OpenStreetMap relation 3492709. The local planar area is approximately 695.5 km². The flight uses perspective projection over a flat ground plane. The wide map uses orthographic projection. It does not include a citywide photogrammetry mesh. Road widths, animated vehicles, windows and most heights are illustrative. OpenStreetMap is incomplete and some structures and streets may be missing or out of date.

| In-county count | Definition |
| ---: | --- |
| 534,178 | Footprints whose bounding-box centres fall in the county, including 5,815 with a construction tag |
| 33 | Additional construction areas |
| 48,538 | Road ways intersecting the county, including some paths, service roads and construction ways |

The 584 tiles include a narrow margin beyond the county boundary, so the packaged counts are larger. The overview uses a compiled image. The browser loads nearby vector tiles as you fly or zoom in, keeps a limited tile cache, and simplifies crowded areas during motion. Zoom closer for small footprints. Data fields, processing steps and licensing are in [ASSETS.md](ASSETS.md). See [the optional preprocessing instructions](tools/atlas/README.md) to rebuild the tiles.

The separate Three.js **Tower tour** has 4,458 general footprints, four custom landmarks and 1,696 road segments in central Nairobi. It has a more detailed Britam façade and spire. Heights, façade materials and roof geometry are approximate.

## Test and publish

```sh
npm test
npm run build
npm run preview
```

Serve the resulting `dist/` folder through a static HTTP or HTTPS host. Relative URLs support a repository subpath. For your own Git repository, copy the extracted source and assets including the lockfile, `.gitignore` and `.env.example`. Keep your existing Git history. Do not commit `.env.local`, `dist/`, `node_modules/`, the original ZIP archives or duplicate `reference-images/`. The four supplied photos already live in `public/photos/`.

Display WebP images are compressed at quality 82 where that saves at least 5%, keeping their original dimensions and filenames. The original KICC JPEGs, map geometry, depth maps, textures and videos are preserved. All tour modes remain available without downloading additional assets.

## Project map

| File | Purpose |
| --- | --- |
| `src/Atlas.jsx`, `src/atlas.css` | County UI, search, controls, pricing markers and selection |
| `src/atlas/geo.js`, `src/atlas/camera.js` | Coordinate transforms, 42-point flight, mouse, keyboard and touch |
| `src/atlas/perspective.js`, `scene.js`, `mesh.js`, `surface.js` | Flight camera, Three.js district meshes, lighting, traffic and picking |
| `src/atlas/software.js`, `public/districts/` | Perspective fallback and rendered stops |
| `src/atlas/draw.js`, `public/atlas/` | City rendering, map tiles, traffic, hit testing, construction and lookup data |
| `tests/atlas.test.js` | All tiles, site IDs, search, projections and rental filters |
| `src/ScrollFilm.jsx`, `src/film.js` | Playback and scroll control for local and bundled videos |
| `src/App.jsx` | View modes, gallery, keyboard controls, navigation and saved units |
| `src/Skyline.jsx`, `src/scroll.js`, `src/places.js` | Photography, animated crops, label anchors, map locations and credit links |
| `src/GoogleCity.jsx` | On-demand Google Maps 3D, wheel controls, error state and satellite fallback |
| `src/Tour.jsx` | GSAP flights, pointer controls, projection, playback and fallback rendering |
| `src/city/nairobi.json`, `src/city/streets.js` | Mapped data, road surfaces, piers and traffic |
| `src/city/world.js`, `src/city/picking.js` | Geometry, towers, trees, picking and individual camera targets |
| `src/city/britam.js` | Britam profile, façade, roof, signage and spire geometry |
| `src/city/cameras.js`, `src/city/viewpoints.js` | Camera poses, clearance and projection |
| `src/city/engine.js`, `src/city/shaders.js` | WebGL 2, lights, façades and vehicles |
| `src/city/roadOverlay.js` | Depth-tested traffic for pre-rendered views |
| `src/Rentals.jsx`, `src/listings.js` | Rental data, filters, room galleries and project credits |
| `tests/skyline.test.js` | Original photo checksums, scroll math, framing and Britam photo controls |
| `tests/tour.test.js` | Camera, coordinates, selection, traffic, geometry, rental, media and map adapter checks |

### Tower tour on devices without WebGL 2

The separate close-up Tower tour fallback includes 216 views. Britam Tower has 72 angles at 5° intervals. Each of the other six stops has 24 angles at 15° intervals. This mode also supports rendered flights along the scroll route, zoom and projected traffic at the default angle of each stop. Other angles show still traffic. The alternate views and clips load on demand. If MP4 playback is unavailable, navigation uses a crossfade.

### Regenerating the optional fallback media

Skip this section unless the camera path or model changes. The checked-in assets are ready to serve. The offline generator uses Python 3, Pillow, NumPy, ModernGL, a Linux EGL implementation such as Mesa and FFmpeg with libx264. After npm ci, run the following from the project root. It overwrites generated assets in public/views, public/depth and public/flights.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install Pillow numpy moderngl
sh tools/bake.sh
npm test
```

### Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. See [ASSETS.md](ASSETS.md) for the database format, downloadable source data, Wikimedia Commons photo credits and licenses, local photos and interiors. Preserve these credits when republishing.
