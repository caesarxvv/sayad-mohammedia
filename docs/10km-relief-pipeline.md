# Sayad 10 km Seabed Relief pipeline

This guide explains how to pre-bake one 10 km seabed cell for the **Seabed Relief** button in the map. The pipeline is offline Python. The web app only reads static files from `/cells/{cell_id}/`, so runtime GIS cost is zero.

## 1. Grid and cell id

The grid is shared by `src/utils/cellGrid.js` and `scripts/generate_10km_cell.py`.

- Anchor: `33.68 N, 7.38 W`
- Step: `0.09 deg` latitude x `0.11 deg` longitude (about 10 km near 33.7 N)
- Cell id: `MA_10KM_<lat*100><N|S>_<abs(lon)*100><E|W>` from the south-west corner
- Example: `MA_10KM_3368N_00738W` has bbox `-7.38,33.68,-7.27,33.77`

A spot or map tap snaps to its cell with `getCellFromLatLon(lat, lon)`. All users share the same key and the same cache.

## 2. Install

GDAL command line tools are required:

```bash
# Ubuntu / Debian / Colab
sudo apt-get update && sudo apt-get install -y gdal-bin
pip install -r scripts/requirements.txt
```

Python packages are CPU-friendly: `numpy`, `rasterio`, `scipy`, `scikit-learn`, `xgboost`, `shapely`, `Pillow`, `h5py`.

## 3. Run a mode

### A. `sdb_cleanroom` (Sentinel-2 + ICESat-2 ATL24, 10 m)

```bash
python scripts/generate_10km_cell.py \
  --cell_id MA_10KM_3368N_00738W \
  --bbox -7.49,33.63,-7.38,33.72 \
  --mode sdb_cleanroom \
  --s2_dir data/s2_2026_05_18 \
  --atl24 data/atl24_20260518.csv \
  --out_dir public/cells/MA_10KM_3368N_00738W
```

- `--s2_dir` holds Sentinel-2 tiles with `B02`, `B03`, `B04`, `B08` in the file names (`.tif` or `.jp2`).
- `--atl24` is a CSV (`lon,lat,depth_m`) or an HDF5 file with lon, lat and bathymetry datasets. Negative depths (elevation) are converted to positive water depth.
- Bands are warped to a regular WGS84 10 m grid. Features: log bands, band ratios and NDWI. A `cKDTree` in metres matches each pixel to the nearest ATL24 water point; pixels farther than `--max_s2_land_distance_m` (default 15 m) stay NoData.
- `XGBRegressor` trains on an 80/20 split. `cell_validation.json` stores `rmse_m`, `r2` and `bias_m`. The tier is `SDB_OPTICAL_10M`.

### B. `s2shores_wave` (CNES/S2Shores CLI, 10-40 m)

```bash
python scripts/generate_10km_cell.py \
  --cell_id MA_10KM_3368N_00738W \
  --bbox -7.49,33.63,-7.38,33.72 \
  --mode s2shores_wave \
  --s2shores_cmd s2shores \
  --s2_dir /path/to/S2_product \
  --delta_times_dir /path/to/delta_times \
  --s2shores_config /path/to/config.yml \
  --out_dir public/cells/MA_10KM_3368N_00738W
```

The script calls S2Shores with `--input_product`, `--product_type`, `--output_dir`, `--config_file`, `--delta_times_dir` and optional `--limit_to_roi` (cell bbox as WKT). The newest GeoTIFF in the output folder is re-projected. If the CLI cannot run on your machine, pass an existing S2Shores GeoTIFF with `--s2shores_tif`. The tier is `WAVE_INVERSION_10_40M` because wave inversion is strongest in 10-40 m and can overestimate shallow surf.

### C. `from_tif` (curated, sonar, Bathymetrix-AI export, ...)

```bash
python scripts/generate_10km_cell.py \
  --cell_id MA_10KM_3368N_00738W \
  --bbox -7.49,33.63,-7.38,33.72 \
  --mode from_tif \
  --input_tif data/my_depth_grid.tif \
  --out_dir public/cells/MA_10KM_3368N_00738W
```

- `--depth_sign auto` treats negative medians as elevation and flips them to positive depth.
- Default tier is `VERIFIED_CURATED`. Override with `--confidence_tier` (for example `LOW_CONFIDENCE_SURF` for rough surf-zone guesses) and `--source_method "..."`.
- Add local structure vectors with `--structures_geojson data/my_structures.geojson` (otherwise an empty `structures.geojson` is written).

## 4. Output and budget

| File | Rule |
| --- | --- |
| `cell_relief.webp` | max 1536 px wide, <= 250 KB |
| `cell_contours.geojson` | levels 0.5, 1, 2, 3, 5, 8, 12 m, simplified, <= 150 KB |
| `structures.geojson` | structure vectors or empty FeatureCollection |
| `cell_meta.json` | provenance, tier, bounds, sizes |
| `delta.tif` | positive-depth GeoTIFF at source grid resolution |

The script fails if the total relief + contours + structures bytes exceed 450 KB. Visual steps:

1. Resample the depth GeoTIFF to a 2 m display grid (`gdalwarp -r cubic`) for anti-aliasing only. Metadata keeps `display_resolution_m: 2` and the true `native_resolution_m`.
2. Invert depth and run `gdaldem hillshade -multidirectional -z 3.0 -s 1.0`.
3. Colour by `scripts/color_ramp.txt` (0 m sand, 1 m cyan, 3 m turquoise, 6 m steel blue, 10 m+ navy). Land and NoData stay transparent.
4. Multiply hillshade luminance onto the colour ramp, resize and save WebP with a quality/size loop.
5. Create contours with `gdal_contour`, then simplify with Douglas-Peucker in a size loop.

## 5. Add the cell to the app

1. Write the cell folder under `public/cells/{cell_id}/`.
2. Copy hand-curated `structures.geojson` next to the other files if you have one.
3. Rebuild and deploy (`npm run build`, then deploy the site as usual).
4. Open the map, press **Seabed Relief**, tap or pan the coast so the 10 km frame sits on the cell, then press **Scan 10 km Zone**.

The app caches each accepted cell in IndexedDB (`sayad-cells` database) after checking the 250 KB / 150 KB / 450 KB budget. No cell baked yet? The map shows `CELL_UNAVAILABLE`, keeps the coastal map, and offers **Pin Structure / Snag / Depth**. Pins are saved as GeoJSON-style records in `localStorage` under `sayad.structurePins.v1`.

## 6. Google Colab snippet

```python
!apt-get -qq update && apt-get -qq install -y gdal-bin
!pip -q install -r scripts/requirements.txt
# Optional: mount Google Drive and copy the repo there first.
!python scripts/generate_10km_cell.py \
  --cell_id MA_10KM_3368N_00738W \
  --bbox -7.49,33.63,-7.38,33.72 \
  --mode sdb_cleanroom \
  --s2_dir /content/s2_bands \
  --atl24 /content/atl24_points.csv \
  --out_dir /content/cell_out
# Then zip /content/cell_out and copy it into public/cells/MA_10KM_3368N_00738W/
!cd /content && zip -r cell_out.zip cell_out
```

Colab has GDAL and enough CPU for one cell at a time. Keep `--jobs 2` on the free tier.

## 7. Licensing and provenance

- **Clean-room:** `scripts/generate_10km_cell.py` is original code. Do not vendor files from `nasa-jpl/Satellite-Derived-Bathymetry` (it has a Caltech non-commercial notice). The published method is only a conceptual reference.
- **CNES/S2Shores:** Apache-2.0. Call it as an external CLI. Tag its output `WAVE_INVERSION_10_40M`.
- **Bathymetrix-AI:** GPL-3.0. Use offline as a research/reference tool only; do not embed its code in this repo. Import its exported GeoTIFF with `from_tif` and record the method in `--source_method`.
- Never show relief without `confidence_tier`, `source_method`, `generated_at` and the non-navigational disclaimer. The map legend reads these values straight from `cell_meta.json`.
