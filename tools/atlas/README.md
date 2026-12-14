# Rebuild the Nairobi map

The app includes all 584 tiles. These steps are optional and only apply when refreshing map data. Use a temporary working directory outside the repository. Allow several gigabytes of free space for the Kenya download and local processing. Use Python 3 with osmium, shapely 2 and Pillow. Obtain a Kenya OSM PBF from [Geofabrik](https://download.geofabrik.de/africa/kenya/index.html). The supplied build used the 13 December 2026 snapshot with MD5 fa3db1c274fb30dc0cb72a10a79d187a.

From the repository root, set the path to the PBF and run the following in a POSIX shell. These commands create a separate output folder. Review the resulting counts and boundary before replacing the checked-in data. Only load the pickle intermediates produced by these scripts.

```sh
ROOT="$PWD"
SOURCE=/absolute/path/to/kenya.osm.pbf
WORK=$(mktemp -d)
cd "$WORK"
python3 -m venv env
. env/bin/activate
python3 -m pip install osmium shapely Pillow
python3 "$ROOT/tools/atlas/bounds.py" "$SOURCE"
python3 "$ROOT/tools/atlas/read.py" "$SOURCE"
python3 "$ROOT/tools/atlas/parks.py" "$SOURCE"
python3 "$ROOT/tools/atlas/pack.py" output meta.json
```

Copy the reviewed output directory to public/atlas and the matching meta.json to src/atlas. When using a new extract, check the relation IDs in parks.py, update the data date, counts and source notes, then review the regression assertions for the new data. Run npm test and npm run build in the repository. The distinct central tower scene uses its own geometry in src/city/nairobi.json.
