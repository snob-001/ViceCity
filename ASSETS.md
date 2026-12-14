# Skyframe asset credits

## Satellite ground image

Contains modified Copernicus Sentinel data (2026). The [Sentinel-2 Level-2A true colour image](https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/37/M/BU/2026/8/S2A_37MBU_20260812_0_L2A/TCI.tif) was acquired on 12 August 2026 at 08:00 UTC. Scene ID is `S2A_37MBU_20260812_0_L2A`. Source via the [Earth Search catalogue](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_37MBU_20260812_0_L2A). See the [Copernicus data terms](https://dataspace.copernicus.eu/terms-and-conditions). Preserve attribution when sharing the image.

The separate image `public/atlas/earth.webp` was reprojected to geographic coordinates, cropped to the atlas bounds and resampled with bilinear interpolation. The 5,400 × 3,600 pixel raster spans 20 km west to 34 km east of the local origin and 16 km north to 20 km south. A second crop of the same scene, `public/atlas/context.webp`, provides the surrounding area at 35 metres per pixel. Both rasters are independent of the OpenStreetMap database. Use `tools/atlas/satellite.sh` with the downloaded TCI GeoTIFF to rebuild the WebP with GDAL.

## County map

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), from [Geofabrik’s Kenya download](https://download.geofabrik.de/africa/kenya/index.html). The source snapshot is `kenya-261213.osm.pbf` dated 13 December 2026. The Nairobi boundary is [relation 3492709](https://www.openstreetmap.org/relation/3492709). The adapted database in `public/atlas/` and `src/atlas/meta.json` is provided under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve visible attribution and access to the adapted data when publishing.

- `map.json` contains the boundary, place labels, counts and names of all 2 km tiles. The source copy in `src/atlas/meta.json` is identical. Tile keys are floor(x/2000) and floor(z/2000) joined with an underscore.
- Each tile is gzip-compressed UTF-8 JSON. Download the index at `./atlas/map.json` and each `./atlas/KEY.bin` listed in its tiles object. Also download `./atlas/lookup.bin` and `./atlas/sites.bin`. The packaged project includes the full adapted database.
- Each tile is an array of three lists. Buildings use [x, z, signed height, status, name or 0, way ID, coordinates]. Negative means an estimated height. Positive is derived from height or floor tags. A construction area has zero height. Status 0 is regular, 1 is a building tagged for construction and 2 is a work area.
- Roads use [x, z, class, lanes, flags, name or 0, way ID, section offset, coordinates]. Negative classes denote runways, watercourses and railways. Other areas use [x, z, type, ID, coordinates]. Shared geometry can be repeated at tile edges. Negative area IDs identify relations.
- Positions use metres east (x) and south (z) from KICC. Each flat coordinate array stores quarter-metre offsets from the feature origin. The estimator uses floor tags, landmark overrides, footprint size and location. Geometry is filtered, simplified, quantised and partitioned. The search index deduplicates names by type. The overview images are rendered from these features.

## 3D flight

The 42 local views under `public/districts/` are rendered from the supplied OpenStreetMap extract, Sentinel-2 ground image, model textures and sky described here. Map data © OpenStreetMap contributors. Contains modified Copernicus Sentinel data (2026). The lights, materials, cranes and vehicles are illustrations. Each view uses the same camera and mesh generator as the WebGL flight.

## Central Nairobi tower tour

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted [Nairobi data](src/city/nairobi.json) is supplied under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The in-app information panel provides the same extract for download. Changes include selecting features, projecting positions to local metres, simplifying footprints, triangulating roofs, deriving street widths and assigning approximate heights where needed.

- `origin` is the latitude and longitude of the local KICC reference. Coordinates are in metres east (x) and south (z). Convert back with `lat = -1.2886893 - z / 110574` and `lng = 36.8231185 + x / 111290`.
- `buildings` contains height, flattened x/z coordinates, roof triangle indices, the height-or-levels tag flag and name. The flag indicates tag presence. Heights can include overrides or conversions.
- `roads` contains name, road class rank, lane count, one-way flag, elevated flag and flattened x/z centerline coordinates.
- `parks` contains water flag, polygon coordinates, triangle indices and sampled vegetation points. `sites` identifies the four separately modeled landmarks.

## KICC photography

The four files under `public/photos/` were supplied with the project. Confirm permission before redistributing the original photography.

The following Wikimedia Commons photographs and their WebP copies and thumbnails under `public/skyline/` are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes consist of resizing, format conversion and cropping the view for the display.

- [0.webp and thumb-0.webp](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Nairobi_skyline_from_the_KICC_rooftop_at_golden_hour.jpg) by Lebu Ayiga
- [19.webp and thumb-19.webp](https://commons.wikimedia.org/wiki/File:Kenyatta_International_Convention_Centre_-_BugWarp_(29).jpg) by BugWarp
- [32.webp and thumb-32.webp](https://commons.wikimedia.org/wiki/File:Kenyatta_International_Convention_Centre_-_BugWarp_(42).jpg) by BugWarp
- [51.webp and thumb-51.webp](https://commons.wikimedia.org/wiki/File:Wikimania_Photowalk_2025_by_Kaizenify_06.jpg) by Kaizenify

## Upper Hill photography

The following three Britam Tower photographs and the resized WebP copies and thumbnails are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The on-screen crop changes with the viewport and the scroll position.

- [b7.webp and thumb-b7.webp](https://commons.wikimedia.org/wiki/File:Britam_Tower_and_surrounding_buildings_in_sunlight_from_Radisson_Blu_hotel,_Nairobi,_KE.jpg) by Daniel Case
- [b5.webp and thumb-b5.webp](https://commons.wikimedia.org/wiki/File:Britam_Tower_and_surrounding_buildings_at_blue_hour_from_Radisson_Blu_hotel,_Nairobi,_KE.jpg) by Daniel Case
- [b9.webp and thumb-b9.webp](https://commons.wikimedia.org/wiki/File:Britam_Tower_Nairobi_Kenya_Night.jpg) by Antony Trivet

## Other assets

- [The Sky Is On Fire](https://polyhaven.com/a/the_sky_is_on_fire) by Greg Zaal, Poly Haven, CC0. The sky is cropped and graded in the shader.
- Manrope via Fontsource. See [the included font license](public/manrope-license.txt). Icons from [Lucide](https://lucide.dev/license).
- Interior examples from [Unsplash](https://unsplash.com/license). The image IDs are preserved below.

## Example interiors

These photographs illustrate space types. They do not document the example addresses.

- [1484154218962-a197022b5858.jpg](https://images.unsplash.com/photo-1484154218962-a197022b5858?w=1100&q=85)
- [1497366754035-f200968a6e72.jpg](https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1100&q=85)
- [1497366811353-6870744d04b2.jpg](https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1100&q=85)
- [1497366858526-0766cadbe8fa.jpg](https://images.unsplash.com/photo-1497366858526-0766cadbe8fa?w=1100&q=85)
- [1505693416388-ac5ce068fe85.jpg](https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1100&q=85)
- [1524758631624-e2822e304c36.jpg](https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=1100&q=85)
- [1560185007-c5ca9d2c014d.jpg](https://images.unsplash.com/photo-1560185007-c5ca9d2c014d?w=1100&q=85)
- [1560448204-e02f11c3d0e2.jpg](https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1100&q=85)
- [1600210492486-724fe5c67fb0.jpg](https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1100&q=85)
- [1600210492493-0946911123ea.jpg](https://images.unsplash.com/photo-1600210492493-0946911123ea?w=1100&q=85)
- [1600607687920-4e2a09cf159d.jpg](https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=1100&q=85)
- [1600607687939-ce8a6c25118c.jpg](https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1100&q=85)

## Across Nairobi

Additional photographs from Wikimedia Commons. The WebP copies and thumbnails are resized with on-screen crops. Each copy retains the indicated license. The district links are orientation guides.

- [n837.webp and thumb-n837.webp](https://commons.wikimedia.org/wiki/File:The_Nairobi_Expressway_in_Chiromo.jpg) by Allan Kamaliki · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n124.webp and thumb-n124.webp](https://commons.wikimedia.org/wiki/File:A_road_in_Westlands,_Nairobi.jpg) by Motoko C. K. · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- [n125.webp and thumb-n125.webp](https://commons.wikimedia.org/wiki/File:Early_morning_traffic_at_Westlands_stage,_Nairobi.jpg) by MarkDenver Karubiu · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n526.webp and thumb-n526.webp](https://commons.wikimedia.org/wiki/File:Karura_Forest_-_BugWarp_(5).jpg) by BugWarp · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n818.webp and thumb-n818.webp](https://commons.wikimedia.org/wiki/File:IMAGES-2886.jpg) by Antony Trivet · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n3.webp and thumb-n3.webp](https://commons.wikimedia.org/wiki/File:Nairobi_Expressway,_2025_(02).jpg) by Bahnfrend · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n813.webp and thumb-n813.webp](https://commons.wikimedia.org/wiki/File:Terminal_1A_JKIA_airside.jpg) by Salama jamaa · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n43.webp and thumb-n43.webp](https://commons.wikimedia.org/wiki/File:Nairobi_South.jpg) by Allan Kamaliki · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [n640.webp and thumb-n640.webp](https://commons.wikimedia.org/wiki/File:Kibera_aerial_view_western_part.jpg) by Kreuzschnabel · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [n834.webp and thumb-n834.webp](https://commons.wikimedia.org/wiki/File:Nairobi_Expressway_(52580581333).jpg) by Ninara · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
