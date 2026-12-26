#!/usr/bin/env python3
"""Sayad offline 10 km seabed relief pipeline (clean-room).

Usage:
  python scripts/generate_10km_cell.py \
    --cell_id MA_10KM_3368N_00738W \
    --bbox -7.49,33.63,-7.38,33.72 \
    --mode sdb_cleanroom \
    --s2_dir /path/to/sentinel2_bands \
    --atl24 /path/to/atl24_points.csv \
    --out_dir public/cells/MA_10KM_3368N_00738W

Modes:
  sdb_cleanroom  Sentinel-2 reflectance + ICESat-2 ATL24 points -> XGBoost depth -> 10 m GeoTIFF.
  s2shores_wave  Calls the CNES/S2Shores CLI (Apache-2.0) and tags output WAVE_INVERSION_10_40M.
  from_tif       Accepts a ready GeoTIFF (curated, sonar, Bathymetrix-AI export, ...).

Outputs in --out_dir:
  cell_relief.webp       shaded relief, max 1536 px wide, <= 250 KB
  cell_contours.geojson  simplified contours at 0.5, 1, 2, 3, 5, 8, 12 m, <= 150 KB
  cell_meta.json         provenance and confidence tier
  structures.geojson     copied from --structures_geojson or an empty FeatureCollection
  cell_validation.json   only for sdb_cleanroom (RMSE, R2, Bias)
  delta.tif              full-resolution positive-depth GeoTIFF for GIS use

Grid convention (same as src/utils/cellGrid.js):
  anchor 33.68 N, 7.38 W; step 0.09 deg latitude x 0.11 deg longitude.
  cell_id format: MA_10KM_<SSSS><N|S>_<WWWWW><E|W> from the south-west corner.

Licensing notes:
  - Clean-room code. No source files from nasa-jpl/Satellite-Derived-Bathymetry
    (Caltech non-commercial notice) are copied or vendored. Its published method is
    used only as a conceptual reference.
  - CNES/S2Shores is Apache-2.0; it is called as an external CLI, not embedded.
  - Bathymetrix-AI is GPL-3.0. Do not vendor it; use only as an offline research tool.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

try:  # Keep --help usable on a machine without the pipeline dependencies.
    import numpy as np
except ImportError:  # pragma: no cover - checked again in preflight
    np = None  # type: ignore[assignment]


GRID_LAT_STEP = 0.09
GRID_LON_STEP = 0.11
GRID_ANCHOR_LAT = 33.68
GRID_ANCHOR_LON = -7.38
CONTOUR_LEVELS = [0.5, 1, 2, 3, 5, 8, 12]
DISPLAY_RES_DEG = 0.00002  # about 2 m, for anti-aliased rendering only
DEFAULT_NODATA = -9999.0
TIERS = ("VERIFIED_CURATED", "SDB_OPTICAL_10M", "WAVE_INVERSION_10_40M", "LOW_CONFIDENCE_SURF")
SCRIPT_DIR = Path(__file__).resolve().parent


def log(msg: str) -> None:
    print(f"[sayad-10km] {msg}", flush=True)


def fail(msg: str) -> "NoReturn":  # type: ignore[name-defined]
    raise SystemExit(f"[sayad-10km] ERROR: {msg}")


def run(cmd: list[str], cwd: Path | None = None) -> None:
    log("$ " + " ".join(str(c) for c in cmd))
    try:
        subprocess.run([str(c) for c in cmd], cwd=str(cwd) if cwd else None, check=True)
    except FileNotFoundError as exc:
        fail(f"Command not found: {cmd[0]}. Install GDAL command line tools ({exc}).")
    except subprocess.CalledProcessError as exc:
        fail(f"Command failed with exit code {exc.returncode}: {' '.join(str(c) for c in cmd)}")


def have_tool(name: str) -> bool:
    return shutil.which(name) is not None


def cell_id_from_sw(south: float, west: float) -> str:
    lat = f"{abs(round(south * 100)):04d}{'N' if south >= 0 else 'S'}"
    lon = f"{abs(round(west * 100)):05d}{'E' if west >= 0 else 'W'}"
    return f"MA_10KM_{lat}_{lon}"


def grid_cell_for(lat: float, lon: float) -> tuple[str, tuple[float, float, float, float]]:
    i = math.floor((lat - GRID_ANCHOR_LAT) / GRID_LAT_STEP + 1e-9)
    j = math.floor((lon - GRID_ANCHOR_LON) / GRID_LON_STEP + 1e-9)
    south = round(GRID_ANCHOR_LAT + i * GRID_LAT_STEP, 6)
    west = round(GRID_ANCHOR_LON + j * GRID_LON_STEP, 6)
    return cell_id_from_sw(south, west), (west, south, round(west + GRID_LON_STEP, 6), round(south + GRID_LAT_STEP, 6))


def parse_bbox(text: str) -> tuple[float, float, float, float]:
    try:
        vals = [float(v.strip()) for v in text.split(",")]
    except ValueError:
        fail("--bbox must be four numbers: min_lon,min_lat,max_lon,max_lat")
    if len(vals) != 4:
        fail("--bbox must have four values: min_lon,min_lat,max_lon,max_lat")
    min_lon, min_lat, max_lon, max_lat = vals
    if not (-180 <= min_lon < max_lon <= 180 and -90 <= min_lat < max_lat <= 90):
        fail("--bbox is out of range or inverted")
    return min_lon, min_lat, max_lon, max_lat


def read_color_ramp(path: Path) -> tuple[np.ndarray, np.ndarray]:
    rows: list[tuple[float, int, int, int, int]] = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or line.lower().startswith("nv"):
            continue
        parts = line.split()
        if len(parts) < 4:
            continue
        try:
            d = float(parts[0])
            r, g, b = (int(float(parts[k])) for k in (1, 2, 3))
            a = int(float(parts[4])) if len(parts) > 4 else 255
        except ValueError:
            continue
        rows.append((d, r, g, b, a))
    if len(rows) < 2:
        fail(f"Colour ramp {path} needs at least two stops")
    rows.sort(key=lambda x: x[0])
    depths = np.array([x[0] for x in rows], dtype=np.float32)
    colors = np.array([[x[1], x[2], x[3], x[4]] for x in rows], dtype=np.float32)
    return depths, colors


def ramp_lookup(depth: np.ndarray, ramp_depths: np.ndarray, ramp_rgb: np.ndarray) -> np.ndarray:
    out = np.empty(depth.shape + (3,), dtype=np.float32)
    for c in range(3):
        out[..., c] = np.interp(depth, ramp_depths, ramp_rgb[:, c])
    return out


def gdal_warp(src: Path, dst: Path, bbox: tuple[float, float, float, float], tr: tuple[float, float], resample: str = "bilinear", src_nodata: float | None = None, dst_nodata: float | None = None) -> None:
    min_lon, min_lat, max_lon, max_lat = bbox
    cmd = ["gdalwarp", "-overwrite", "-t_srs", "EPSG:4326", "-te", str(min_lon), str(min_lat), str(max_lon), str(max_lat), "-tr", str(tr[0]), str(tr[1]), "-r", resample]
    if src_nodata is not None:
        cmd += ["-srcnodata", str(src_nodata)]
    if dst_nodata is not None:
        cmd += ["-dstnodata", str(dst_nodata)]
    cmd += [str(src), str(dst)]
    run(cmd)


def resolve_s2_bands(s2_dir: Path) -> list[Path]:
    if not s2_dir.exists():
        fail(f"--s2_dir does not exist: {s2_dir}")
    files = [p for p in s2_dir.rglob("*") if p.suffix.lower() in {".tif", ".tiff", ".jp2"}]
    bands: list[Path] = []
    for band in ("B02", "B03", "B04", "B08"):
        hit = next((p for p in files if band in p.name.upper()), None)
        if not hit:
            fail(f"Missing Sentinel-2 band {band} under {s2_dir}. Put B02, B03, B04 and B08 tiles in this folder.")
        bands.append(hit)
    return bands


def read_atl24_points(path: Path) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Read ICESat-2 ATL24 along-track bathymetry. Clean-room CSV or HDF5 reader."""
    if not path.exists():
        fail(f"ATL24 file does not exist: {path}")
    lon: list[float] = []
    lat: list[float] = []
    depth: list[float] = []
    if path.suffix.lower() in {".h5", ".hdf5", ".he5"}:
        try:
            import h5py
        except ImportError:
            fail("h5py is needed to read ATL24 HDF5. Install scripts/requirements.txt or use a CSV export.")
        with h5py.File(path, "r") as h5:
            names: list[str] = []

            def visit(name: str, obj: object) -> None:
                if isinstance(obj, h5py.Dataset) and obj.ndim >= 1:
                    names.append(name)

            h5.visititems(visit)
            def pick(keys: tuple[str, ...]) -> str | None:
                return next((n for n in names if any(k in n.lower() for k in keys)), None)

            lon_name = pick(("lon", "longitude"))
            lat_name = pick(("lat", "latitude"))
            depth_name = pick(("bathy", "depth", "atl24bathymetry"))
            if not (lon_name and lat_name and depth_name):
                fail(f"Could not find lon/lat/depth datasets in {path}. Found: {names[:20]}")
            lo = np.asarray(h5[lon_name][()], dtype=np.float64).ravel()
            la = np.asarray(h5[lat_name][()], dtype=np.float64).ravel()
            de = np.asarray(h5[depth_name][()], dtype=np.float64).ravel()
    else:
        with path.open("r", encoding="utf-8", newline="") as fh:
            reader = csv.DictReader(fh)
            if not reader.fieldnames:
                fail(f"No header row in {path}")
            lower = {name.lower(): name for name in reader.fieldnames}
            def col(keys: tuple[str, ...]) -> str | None:
                return next((lower[k] for k in lower if any(key in k for key in keys)), None)

            c_lon = col(("lon", "longitude", "x"))
            c_lat = col(("lat", "latitude", "y"))
            c_depth = col(("depth_m", "bathymetry", "bathy", "depth", "z_bathy"))
            if not (c_lon and c_lat and c_depth):
                fail(f"CSV {path} needs lon, lat and depth_m columns. Found: {reader.fieldnames}")
            for row in reader:
                try:
                    lo, la, de = float(row[c_lon]), float(row[c_lat]), float(row[c_depth])
                except (TypeError, ValueError):
                    continue
                lon.append(lo)
                lat.append(la)
                depth.append(de)
        lo = np.asarray(lon, dtype=np.float64)
        la = np.asarray(lat, dtype=np.float64)
        de = np.asarray(depth, dtype=np.float64)
    ok = np.isfinite(lo) & np.isfinite(la) & np.isfinite(de)
    lo, la, de = lo[ok], la[ok], de[ok]
    # Photon bathymetry is often stored as negative elevation. Keep water depth positive.
    if de.size and np.nanmedian(de) < 0:
        de = -de
    ok = de > 0
    return lo[ok], la[ok], de[ok]


def write_geotiff(path: Path, array: np.ndarray, transform: object, nodata: float) -> None:
    import rasterio

    profile = {
        "driver": "GTiff",
        "height": array.shape[0],
        "width": array.shape[1],
        "count": 1,
        "dtype": "float32",
        "crs": "EPSG:4326",
        "transform": transform,
        "nodata": nodata,
        "compress": "deflate",
        "tiled": True,
        "blockxsize": 256,
        "blockysize": 256,
    }
    with rasterio.open(path, "w", **profile) as dst:
        dst.write(array.astype(np.float32), 1)


def read_band(path: Path) -> tuple[np.ndarray, object, float]:
    import rasterio

    with rasterio.open(path) as src:
        return src.read(1).astype(np.float32), src.transform, float(src.nodata) if src.nodata is not None else DEFAULT_NODATA


# ---------------------------------------------------------------------------
# Engine adapters
# ---------------------------------------------------------------------------

def adapter_sdb_cleanroom(args: argparse.Namespace, work: Path, bbox: tuple[float, float, float, float], out_dir: Path) -> dict:
    """Adapter A: clean-room SDB with Sentinel-2 bands, ATL24 points, local cKDTree and XGBoost."""
    try:
        import rasterio
        import xgboost as xgb
        from scipy.spatial import cKDTree
        from sklearn.metrics import mean_squared_error, r2_score
        from sklearn.model_selection import train_test_split
    except ImportError as exc:
        fail(f"Missing Python package for sdb_cleanroom: {exc}. Run: pip install -r scripts/requirements.txt")

    if not args.s2_dir:
        fail("--s2_dir is required for sdb_cleanroom")
    if not args.atl24:
        fail("--atl24 is required for sdb_cleanroom (CSV or HDF5 with ATL24 bathymetry points)")
    bands = resolve_s2_bands(Path(args.s2_dir))
    aligned: list[Path] = []
    for band in bands:
        dst = work / f"band_{band.stem}.tif"
        gdal_warp(band, dst, bbox, (0.0001, 0.0001), "bilinear")  # regular ~10 m WGS84 grid
        aligned.append(dst)
    arrays: list[np.ndarray] = []
    transform = None
    for p in aligned:
        arr, transform, nodata = read_band(p)
        arr = np.where(np.isfinite(arr) & (arr > -9000) & (arr != nodata), arr, np.nan).astype(np.float32)
        arrays.append(arr)
    if transform is None:
        fail("No Sentinel-2 bands were warped")
    b02, b03, b04, b08 = [np.maximum(a, 0.0) for a in arrays]
    eps = 1e-4
    ndwi = (b02 - b08) / (b02 + b08 + eps)
    valid_s2 = np.isfinite(b02) & np.isfinite(b03) & np.isfinite(b04) & np.isfinite(b08) & ((b02 + b03 + b04 + b08) > 0.01)
    features = np.stack([
        np.log(b02 + eps), np.log(b03 + eps), np.log(b04 + eps), np.log(b08 + eps),
        np.log((b03 + eps) / (b02 + eps)), np.log((b03 + eps) / (b04 + eps)), ndwi,
        (b02 - b04) / (b02 + b04 + eps),
    ], axis=-1).astype(np.float32)

    p_lon, p_lat, p_depth = read_atl24_points(Path(args.atl24))
    rows, cols = rasterio.transform.rowcol(transform, p_lon, p_lat)
    rows = np.asarray(rows)
    cols = np.asarray(cols)
    h, w = b02.shape
    inside = (rows >= 0) & (rows < h) & (cols >= 0) & (cols < w)
    rows, cols, p_depth, p_lon, p_lat = rows[inside], cols[inside], p_depth[inside], p_lon[inside], p_lat[inside]
    ok = valid_s2[rows, cols] & (p_depth > 0)
    rows, cols, p_depth = rows[ok], cols[ok], p_depth[ok]
    if p_depth.size < 30:
        fail(f"Only {p_depth.size} valid ATL24 points fall on valid water pixels. Need at least 30.")
    X = features[rows, cols]
    y = p_depth.astype(np.float32)
    idx = np.arange(y.size)
    tr, te = train_test_split(idx, test_size=0.2, random_state=42) if y.size >= 40 else (idx, idx)
    model = xgb.XGBRegressor(
        objective="reg:squarederror", n_estimators=300, max_depth=6, learning_rate=0.05,
        subsample=0.85, colsample_bytree=0.85, reg_lambda=1.0, random_state=42, n_jobs=int(args.jobs),
    )
    model.fit(X[tr], y[tr])
    pred_test = np.maximum(model.predict(X[te]), 0)
    rmse = float(np.sqrt(mean_squared_error(y[te], pred_test)))
    r2 = float(r2_score(y[te], pred_test)) if y[te].size > 1 else float("nan")
    bias = float(np.mean(pred_test - y[te]))
    validation = {"n_points": int(y.size), "n_train": int(tr.size), "n_test": int(te.size), "rmse_m": round(rmse, 3), "r2": round(r2, 4) if math.isfinite(r2) else None, "bias_m": round(bias, 3)}
    log(f"SDB validation: {validation}")

    # Local metre grid for distance matching (cKDTree in metres, not degrees).
    lat0 = math.radians((bbox[1] + bbox[3]) / 2)
    m_per_deg_lat = 110540.0
    m_per_deg_lon = 111320.0 * math.cos(lat0)
    tree = cKDTree(np.column_stack([p_lon * m_per_deg_lon, p_lat * m_per_deg_lat]))
    rr, cc = np.nonzero(valid_s2)
    xs, ys = rasterio.transform.xy(transform, rr, cc, offset="center")
    xs = np.asarray(xs); ys = np.asarray(ys)
    dist, _ = tree.query(np.column_stack([xs * m_per_deg_lon, ys * m_per_deg_lat]), k=1, workers=int(args.jobs) if args.jobs != -1 else 1)
    keep = dist <= float(args.max_s2_land_distance_m)
    log(f"Pixels: {valid_s2.sum()} valid water, {keep.sum()} within {args.max_s2_land_distance_m} m of an ATL24 point")
    depth = np.full((h, w), DEFAULT_NODATA, dtype=np.float32)
    chunk = 200_000
    ptr = 0
    while ptr < keep.sum():
        sel = keep[ptr:ptr + chunk]
        ptr += chunk
        if not sel.any():
            continue
        out_idx = ptr - chunk + np.nonzero(sel)[0] if ptr > chunk else np.nonzero(sel)[0]
        # out_idx indexes the compact arrays rr, cc; convert back to full-grid rows/cols.
        full_rows = rr[out_idx]
        full_cols = cc[out_idx]
        Xc = features[full_rows, full_cols]
        depth[full_rows, full_cols] = np.maximum(model.predict(Xc), 0.05).astype(np.float32)
    out_tif = out_dir / "delta.tif"
    write_geotiff(out_tif, depth, transform, DEFAULT_NODATA)
    (out_dir / "cell_validation.json").write_text(json.dumps(validation, indent=2), encoding="utf-8")
    return {
        "depth_tif": out_tif, "native_resolution_m": 10,
        "confidence_tier": "SDB_OPTICAL_10M",
        "source_method": f"Clean-room Sentinel-2 optical SDB + ICESat-2 ATL24 (XGBoost; RMSE {rmse:.2f} m, R2 {r2:.2f}, bias {bias:+.2f} m)",
        "validation": validation,
    }


def _newest_tif(folder: Path) -> Path | None:
    tifs = sorted(folder.rglob("*.tif"), key=lambda p: p.stat().st_mtime, reverse=True)
    return tifs[0] if tifs else None


def _newest_nc(folder: Path) -> Path | None:
    ncs = sorted(folder.rglob("*.nc"), key=lambda p: p.stat().st_mtime, reverse=True)
    return ncs[0] if ncs else None


def _nc_to_geotiff(nc_path: Path, out_tif: Path) -> Path:
    """Convert an S2Shores NetCDF output to a GeoTIFF depth raster (metres)."""
    try:
        import netCDF4
        import numpy as np
        import rasterio
        from rasterio.transform import from_origin
    except Exception as e:
        fail(f"Missing dependency for NetCDF conversion: {e}")
    ds = netCDF4.Dataset(str(nc_path))
    if "Depth" not in ds.variables:
        fail("S2Shores NetCDF has no 'Depth' variable")
    depth = np.asarray(ds.variables["Depth"][:], dtype="float32")
    if depth.ndim == 4:
        depth = depth[0, 0]
    elif depth.ndim == 3:
        depth = depth[0]
    x = np.asarray(ds.variables["x"][:], dtype="float64")
    y = np.asarray(ds.variables["y"][:], dtype="float64")
    # resolution from coordinate spacing
    rx = float(abs(x[1] - x[0])) if x.size > 1 else 1.0
    ry = float(abs(y[1] - y[0])) if y.size > 1 else 1.0
    # y may be descending
    if y[1] < y[0]:
        depth = np.flipud(depth)
        y = y[::-1]
    transform = from_origin(float(x[0]) - rx / 2.0, float(y[-1]) + ry / 2.0, rx, ry)
    # CRS from spatial_ref
    crs = None
    # global attr epsg is like 'EPSG:32629'
    try:
        epsg = ds.getncattr("epsg")
        if isinstance(epsg, str) and epsg.upper().startswith("EPSG:"):
            crs = epsg
        elif epsg is not None:
            crs = f"EPSG:{epsg}"
    except Exception:
        crs = None
    if crs is None and "spatial_ref" in ds.variables:
        sr = ds.variables["spatial_ref"]
        try:
            wkt = sr.getncattr("spatial_ref")
        except Exception:
            wkt = None
        if wkt:
            # extract EPSG code from WKT tail
            import re
            m = re.search(r'AUTHORITY\["EPSG","(\d+)"\]\s*$', str(wkt))
            if m:
                crs = f"EPSG:{m.group(1)}"
    if crs is None:
        crs = "EPSG:4326"
    ds.close()
    profile = {
        "driver": "GTiff", "height": depth.shape[0], "width": depth.shape[1],
        "count": 1, "dtype": "float32", "crs": crs, "transform": transform, "nodata": DEFAULT_NODATA,
    }
    with rasterio.open(out_tif, "w", **profile) as dst:
        # replace non-finite with nodata
        arr = np.where(np.isfinite(depth), depth, DEFAULT_NODATA)
        dst.write(arr.astype("float32"), 1)
    return out_tif


def adapter_s2shores_wave(args: argparse.Namespace, work: Path, bbox: tuple[float, float, float, float], out_dir: Path) -> dict:
    """Adapter B: call the CNES/S2Shores CLI, then re-project its GeoTIFF to the cell bbox."""
    if not args.s2_dir and not args.s2shores_input:
        fail("--s2_dir or --s2shores_input is required for s2shores_wave")
    cli_dir = work / "s2shores"
    cli_dir.mkdir(parents=True, exist_ok=True)
    if have_tool(args.s2shores_cmd) or Path(args.s2shores_cmd).exists():
        cmd = [args.s2shores_cmd, "--input_product", args.s2shores_input or args.s2_dir, "--product_type", args.s2shores_product_type, "--output_dir", str(cli_dir)]
        if args.s2shores_config:
            cmd += ["--config_file", args.s2shores_config]
        if args.delta_times_dir:
            cmd += ["--delta_times_dir", args.delta_times_dir]
        if args.limit_to_roi:
            # S2Shores accepts a WKT polygon for --limit_to_roi.
            min_lon, min_lat, max_lon, max_lat = bbox
            wkt = f"POLYGON(({min_lon} {min_lat},{max_lon} {min_lat},{max_lon} {max_lat},{min_lon} {max_lat},{min_lon} {min_lat}))"
            cmd += ["--limit_to_roi", wkt]
        run(cmd, cwd=cli_dir)
    elif args.s2shores_tif:
        log("S2Shores CLI not found; using --s2shores_tif as an already computed S2Shores export.")
    else:
        fail("S2Shores CLI not found. Install CNES/S2Shores (Apache-2.0), set --s2shores_cmd, or pass an existing S2Shores GeoTIFF with --s2shores_tif.")

    src = Path(args.s2shores_tif) if args.s2shores_tif else _newest_tif(cli_dir)
    # S2Shores writes NetCDF (.nc); convert the newest one to a GeoTIFF depth raster.
    if src is None or not src.exists():
        nc = _newest_nc(cli_dir)
        if nc is not None:
            src = _nc_to_geotiff(nc, work / "s2shores_depth.tif")
    if not src or not src.exists():
        fail(f"S2Shores finished but no GeoTIFF/NetCDF was found under {cli_dir}")
    warped = work / "s2shores_wgs84.tif"
    try:
        import rasterio
        from rasterio.warp import transform_bounds
        with rasterio.open(src) as ds:
            b = transform_bounds(ds.crs, "EPSG:4326", *ds.bounds)
            lat_mid = math.radians((b[1] + b[3]) / 2)
            native = max(abs(ds.transform.a), abs(ds.transform.e)) * 111320.0
            native = float(max(200.0, min(1000.0, native)))
    except Exception:
        native = 300.0
    gdal_warp(src, warped, bbox, (0.0001, 0.0001), "bilinear")
    arr, transform, nodata = read_band(warped)
    valid = np.isfinite(arr) & (arr != nodata) & (np.abs(arr) > 1e-6)
    if valid.any() and np.nanmedian(arr[valid]) < 0:
        arr = np.where(valid, -arr, DEFAULT_NODATA)
    else:
        arr = np.where(valid & (arr > 0), arr, DEFAULT_NODATA)
    out_tif = out_dir / "delta.tif"
    write_geotiff(out_tif, arr.astype(np.float32), transform, DEFAULT_NODATA)
    return {
        "depth_tif": out_tif, "native_resolution_m": round(native),
        "confidence_tier": "WAVE_INVERSION_10_40M",
        "source_method": "CNES/S2Shores wave-kinematics bathymetry inversion (best in 10-40 m; may overestimate shallow surf)",
    }


def adapter_from_tif(args: argparse.Namespace, work: Path, bbox: tuple[float, float, float, float], out_dir: Path) -> dict:
    """Adapter C: accept any GeoTIFF, re-project it to a regular WGS84 10 m grid and continue."""
    if not args.input_tif:
        fail("--input_tif is required for from_tif")
    src = Path(args.input_tif)
    if not src.exists():
        fail(f"--input_tif does not exist: {src}")
    warped = work / "input_wgs84.tif"
    gdal_warp(src, warped, bbox, (0.0001, 0.0001), "bilinear")
    arr, transform, nodata = read_band(warped)
    finite = np.isfinite(arr) & (arr != nodata)
    vals = arr[finite]
    if vals.size and args.depth_sign == "negative":
        arr = np.where(finite, -arr, DEFAULT_NODATA)
    elif vals.size and args.depth_sign == "auto" and np.nanmedian(vals) < 0:
        arr = np.where(finite, -arr, DEFAULT_NODATA)
    arr = np.where(np.isfinite(arr) & (arr > 0), arr, DEFAULT_NODATA).astype(np.float32)
    out_tif = out_dir / "delta.tif"
    write_geotiff(out_tif, arr, transform, DEFAULT_NODATA)
    native = args.native_resolution_m
    if native is None:
        try:
            import rasterio
            from rasterio.warp import transform_bounds
            with rasterio.open(src) as ds:
                b = transform_bounds(ds.crs, "EPSG:4326", *ds.bounds)
                lat_mid = math.radians((b[1] + b[3]) / 2)
                if ds.crs and ds.crs.is_geographic:
                    native = abs(ds.transform.a) * 111320.0 * math.cos(lat_mid)
                else:
                    native = max(abs(ds.transform.a), abs(ds.transform.e))
        except Exception:
            native = 10.0
    tier = args.confidence_tier or "VERIFIED_CURATED"
    if tier not in TIERS:
        fail(f"--confidence_tier must be one of {TIERS}")
    return {
        "depth_tif": out_tif, "native_resolution_m": round(float(native), 1),
        "confidence_tier": tier,
        "source_method": args.source_method or f"User-supplied GeoTIFF: {src.name}",
    }


# ---------------------------------------------------------------------------
# Visual synthesis
# ---------------------------------------------------------------------------

def smooth_display_grid(depth_tif: Path, work: Path, bbox: tuple[float, float, float, float]) -> Path:
    """Resample to a 2 m display grid. This is anti-aliasing only, never native accuracy."""
    display = work / "display_depth.tif"
    gdal_warp(depth_tif, display, bbox, (DISPLAY_RES_DEG, DISPLAY_RES_DEG), "cubic", src_nodata=DEFAULT_NODATA, dst_nodata=DEFAULT_NODATA)
    return display


def build_hillshade(display_depth: Path, work: Path) -> Path:
    import rasterio

    with rasterio.open(display_depth) as src:
        depth = src.read(1).astype(np.float32)
        transform = src.transform
        nodata = float(src.nodata) if src.nodata is not None else DEFAULT_NODATA
    valid = np.isfinite(depth) & (depth != nodata) & (depth >= -0.5)
    # gdaldem treats higher values as higher ground, so invert depth for the seabed surface.
    inverted = np.where(valid, -np.maximum(depth, 0.0), DEFAULT_NODATA).astype(np.float32)
    inv_path = work / "display_inverted.tif"
    write_geotiff(inv_path, inverted, transform, DEFAULT_NODATA)
    hs_path = work / "hillshade.tif"
    run(["gdaldem", "hillshade", "-multidirectional", "-z", "3.0", "-s", "1.0", str(inv_path), str(hs_path)])
    return hs_path


def build_relief_webp(display_depth: Path, hillshade_path: Path, out_path: Path, ramp_path: Path, max_bytes: int, max_depth_m: float) -> dict:
    import rasterio
    from PIL import Image

    with rasterio.open(display_depth) as src:
        depth = src.read(1).astype(np.float32)
        nodata = float(src.nodata) if src.nodata is not None else DEFAULT_NODATA
    with rasterio.open(hillshade_path) as src:
        shade = src.read(1).astype(np.float32)
    if shade.shape != depth.shape:
        fail("Hillshade grid does not match the display depth grid")
    valid = np.isfinite(depth) & (depth != nodata) & (depth >= -0.5) & (depth <= max_depth_m)
    depth_c = np.where(valid, np.clip(depth, 0.0, max_depth_m), 0.0)
    ramp_d, ramp_rgb = read_color_ramp(ramp_path)
    # The ramp is authored in elevation (0 m surface, negative underwater).
    # Display depths are positive, so look the ramp up at -depth.
    rgb = ramp_lookup(-depth_c, ramp_d, ramp_rgb)
    lum = np.clip((shade - 1.0) / 253.0, 0.0, 1.0)
    factor = np.clip(0.55 + 0.55 * lum, 0.48, 1.16)
    rgb = np.clip(rgb * factor[..., None], 0, 255).astype(np.uint8)
    alpha = np.where(valid, 255, 0).astype(np.uint8)
    rgba = np.dstack([rgb, alpha])
    img = Image.fromarray(rgba, mode="RGBA")
    max_width = 1536
    if img.width > max_width:
        img = img.resize((max_width, max(1, round(img.height * max_width / img.width))), Image.Resampling.LANCZOS)
    quality = 84
    saved = False
    while not saved:
        img.save(out_path, "WEBP", quality=quality, method=6)
        size = out_path.stat().st_size
        if size <= max_bytes:
            saved = True
        elif quality > 48:
            quality -= 6
        elif img.width > 720:
            img = img.resize((max(720, round(img.width * 0.85)), max(1, round(img.height * 0.85))), Image.Resampling.LANCZOS)
            quality = 72
        else:
            fail(f"Could not fit {out_path.name} under {max_bytes // 1024} KB even at low quality")
    log(f"Relief image: {img.width}x{img.height}px, {size // 1024} KB, quality {quality}")
    return {"width": img.width, "height": img.height, "bytes": size, "quality": quality}


def _line_coords(geom: object) -> list[list[list[float]]]:
    gtype = getattr(geom, "geom_type", "")
    if gtype == "LineString":
        return [list(geom.coords)]  # type: ignore[attr-defined]
    if gtype in {"MultiLineString", "GeometryCollection"}:
        out: list[list[list[float]]] = []
        for g in getattr(geom, "geoms", []):
            out.extend(_line_coords(g))
        return out
    return []


def simplify_contours(raw_features: list[dict], tolerance: float, min_length: float, keep_fraction: float) -> dict:
    from shapely.geometry import LineString, mapping, shape

    lines: list[tuple[float, float, list[list[float]], float]] = []
    for feat in raw_features:
        try:
            geom = shape(feat.get("geometry"))
        except Exception:
            continue
        props = feat.get("properties") or {}
        raw_depth = props.get("depth_m", props.get("depth", props.get("elevation", props.get("ID"))))
        try:
            level = float(raw_depth)
        except (TypeError, ValueError):
            continue
        if level < 0:
            level = -level
        for coords in _line_coords(geom):
            line = LineString(coords)
            if not line.is_valid or line.length <= 0:
                continue
            lines.append((level, line.length, coords, line.length))
    lines.sort(key=lambda x: x[1], reverse=True)
    keep = max(1, int(math.ceil(len(lines) * max(0.05, min(1.0, keep_fraction))))) if lines else 0
    out_features: list[dict] = []
    # Simplify with Douglas-Peucker; drop lines shorter than min_length.
    for level, _length, coords, _ in lines[:keep]:
        simp = LineString(coords).simplify(tolerance, preserve_topology=False)
        if simp.is_empty or simp.length < min_length:
            continue
        mapped = mapping(simp)
        ring = [[round(float(x), 5), round(float(y), 5)] for x, y in mapped["coordinates"]]
        if len(ring) < 2:
            continue
        out_features.append({
            "type": "Feature",
            "properties": {"depth_m": round(level, 2)},
            "geometry": {"type": "LineString", "coordinates": ring},
        })
    return {"type": "FeatureCollection", "features": out_features}


def build_contours(display_depth: Path, work: Path, out_path: Path, max_bytes: int) -> dict:
    raw_path = work / "contours_raw.geojson"
    cmd = ["gdal_contour", "-fl"] + [str(v) for v in CONTOUR_LEVELS] + ["-a", "depth_m", str(display_depth), str(raw_path), "-f", "GeoJSON"]
    run(cmd)
    raw = json.loads(raw_path.read_text(encoding="utf-8"))
    feats = raw.get("features", [])
    log(f"Raw contour lines: {len(feats)}")
    tolerances = [0.00002, 0.00003, 0.00005, 0.00008, 0.00012, 0.00018, 0.00028, 0.0004]
    min_lengths = [0.00012, 0.00018, 0.0003, 0.0005]
    min_bytes = 10**9
    for tol in tolerances:
        for min_len in min_lengths:
            for fraction in (1.0, 0.8, 0.65, 0.5, 0.38, 0.28):
                fc = simplify_contours(feats, tol, min_len, fraction)
                text = json.dumps(fc, ensure_ascii=False, separators=(",", ":"))
                size = len(text.encode("utf-8"))
                min_bytes = min(min_bytes, size)
                if size <= max_bytes and fc["features"]:
                    out_path.write_text(text, encoding="utf-8")
                    log(f"Contours: {len(fc['features'])} lines, {size // 1024} KB (tol {tol}, fraction {fraction})")
                    return {"features": len(fc["features"]), "bytes": size, "tolerance_deg": tol}
    fail(f"Could not simplify contours below {max_bytes // 1024} KB (smallest was {min_bytes // 1024} KB)")


def copy_structures(args: argparse.Namespace, out_dir: Path) -> None:
    target = out_dir / "structures.geojson"
    if args.structures_geojson:
        src = Path(args.structures_geojson)
        if not src.exists():
            fail(f"--structures_geojson does not exist: {src}")
        data = json.loads(src.read_text(encoding="utf-8"))
        if data.get("type") != "FeatureCollection":
            fail("--structures_geojson must be a GeoJSON FeatureCollection")
        target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    elif not target.exists():
        target.write_text(json.dumps({"type": "FeatureCollection", "features": []}), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate one pre-baked 10 km seabed relief cell (clean-room, zero runtime GIS cost).")
    parser.add_argument("--cell_id", required=True, help="Canonical cell id, e.g. MA_10KM_3368N_00738W")
    parser.add_argument("--bbox", required=True, help="min_lon,min_lat,max_lon,max_lat (WGS84)")
    parser.add_argument("--mode", required=True, choices=["sdb_cleanroom", "s2shores_wave", "from_tif"])
    parser.add_argument("--out_dir", required=True, help="Output folder, e.g. public/cells/MA_10KM_3368N_00738W")
    parser.add_argument("--input_tif", help="Adapter C: precomputed depth/elevation GeoTIFF")
    parser.add_argument("--s2_dir", help="Adapter A/B: folder with Sentinel-2 B02, B03, B04, B08 tiles (or S2Shores input product)")
    parser.add_argument("--atl24", help="Adapter A: ICESat-2 ATL24 CSV/HDF5 with lon, lat and depth_m")
    parser.add_argument("--s2shores_cmd", default="s2shores", help="Adapter B: S2Shores CLI executable or path")
    parser.add_argument("--s2shores_input", help="Adapter B: explicit --input_product value")
    parser.add_argument("--s2shores_tif", help="Adapter B: existing S2Shores GeoTIFF if the CLI cannot run here")
    parser.add_argument("--s2shores_product_type", default="S2", choices=["S2", "geotiff"], help="Adapter B: --product_type")
    parser.add_argument("--s2shores_config", help="Adapter B: --config_file")
    parser.add_argument("--delta_times_dir", help="Adapter B: S2A/S2B/S2C acquisition timing directory")
    parser.add_argument("--limit_to_roi", action="store_true", help="Adapter B: pass the cell bbox as WKT to --limit_to_roi")
    parser.add_argument("--native_resolution_m", type=float, help="Adapter C: native source resolution in metres (for metadata only)")
    parser.add_argument("--confidence_tier", choices=TIERS, help="Adapter C: override confidence tier (default VERIFIED_CURATED)")
    parser.add_argument("--source_method", help="Adapter C: provenance text")
    parser.add_argument("--depth_sign", choices=["auto", "positive", "negative"], default="auto", help="Adapter C: source sign. negative = elevation (sea below 0); auto detects")
    parser.add_argument("--tidal_datum_note", default="Depths are relative to the source tidal datum and are for reading relief only. Not a chart datum and not for navigation.")
    parser.add_argument("--structures_geojson", help="Optional hand-curated structures.geojson to copy into the cell")
    parser.add_argument("--jobs", type=int, default=2, help="CPU threads for XGBoost / KDTree (default 2 to stay light)")
    parser.add_argument("--max_s2_land_distance_m", type=float, default=15.0, help="Adapter A: NoData beyond this distance (m) from a valid ATL24 water point")
    parser.add_argument("--max_webp_kb", type=int, default=250)
    parser.add_argument("--max_contours_kb", type=int, default=150)
    parser.add_argument("--max_display_depth_m", type=float, default=60.0, help="Pixels deeper than this are treated as NoData for display")
    parser.add_argument("--skip_preflight", action="store_true")
    args = parser.parse_args()

    bbox = parse_bbox(args.bbox)
    if not args.skip_preflight:
        for tool in ("gdalwarp", "gdaldem", "gdal_contour"):
            if not have_tool(tool):
                fail(f"GDAL tool '{tool}' is missing. Install GDAL (for Colab: apt-get install -y gdal-bin).")
        for mod in ("numpy", "rasterio", "PIL", "shapely"):
            try:
                __import__(mod)
            except ImportError as exc:
                fail(f"Python module '{mod}' is missing: {exc}. Run: pip install -r scripts/requirements.txt")
        expected, _ = grid_cell_for((bbox[1] + bbox[3]) / 2, (bbox[0] + bbox[2]) / 2)
        if args.cell_id != expected:
            log(f"Note: cell_id {args.cell_id} differs from the grid key at the bbox centre ({expected}). The explicit --cell_id is kept.")

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    work = out_dir / ".work"
    work.mkdir(parents=True, exist_ok=True)
    ramp_path = SCRIPT_DIR / "color_ramp.txt"
    if not ramp_path.exists():
        fail(f"Missing colour ramp: {ramp_path}")

    log(f"Cell {args.cell_id} | mode {args.mode} | bbox {bbox}")
    if args.mode == "sdb_cleanroom":
        info = adapter_sdb_cleanroom(args, work, bbox, out_dir)
    elif args.mode == "s2shores_wave":
        info = adapter_s2shores_wave(args, work, bbox, out_dir)
    else:
        info = adapter_from_tif(args, work, bbox, out_dir)

    depth_tif: Path = info["depth_tif"]
    display_depth = smooth_display_grid(depth_tif, work, bbox)
    hs_path = build_hillshade(display_depth, work)
    webp_path = out_dir / "cell_relief.webp"
    webp_info = build_relief_webp(display_depth, hs_path, webp_path, ramp_path, args.max_webp_kb * 1024, args.max_display_depth_m)
    contours_path = out_dir / "cell_contours.geojson"
    contour_info = build_contours(display_depth, work, contours_path, args.max_contours_kb * 1024)
    copy_structures(args, out_dir)

    try:
        import rasterio
        with rasterio.open(display_depth) as src:
            d = src.read(1).astype(np.float32)
            nodata = float(src.nodata) if src.nodata is not None else DEFAULT_NODATA
        valid = np.isfinite(d) & (d != nodata) & (d >= 0)
        if not valid.any():
            fail("Depth grid has no valid water pixels after processing")
        if int(valid.sum()) >= 20:
            p1, p99 = np.percentile(d[valid], [1, 99])
            min_depth, max_depth = float(p1), float(p99)
        else:
            min_depth, max_depth = float(np.nanmin(d[valid])), float(np.nanmax(d[valid]))
    except Exception as exc:
        fail(f"Could not compute depth statistics: {exc}")

    total_cell_bytes = webp_path.stat().st_size + contours_path.stat().st_size + (out_dir / "structures.geojson").stat().st_size
    meta = {
        "cell_id": args.cell_id,
        "bbox": list(bbox),
        "min_depth_m": round(max(0.0, min_depth), 2),
        "max_depth_m": round(max_depth, 2),
        "native_resolution_m": info["native_resolution_m"],
        "display_resolution_m": 2,
        "confidence_tier": info["confidence_tier"],
        "source_method": info["source_method"],
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "tidal_datum_note": args.tidal_datum_note,
        "disclaimer": "Not for navigation. Satellite or curated relief is a reading aid, not a chart. Verify depths and sea state locally.",
        "grid": {"lat_step_deg": GRID_LAT_STEP, "lon_step_deg": GRID_LON_STEP, "anchor_lat": GRID_ANCHOR_LAT, "anchor_lon": GRID_ANCHOR_LON},
        "files": {"relief": "cell_relief.webp", "contours": "cell_contours.geojson", "structures": "structures.geojson", "delta": "delta.tif"},
        "sizes_bytes": {
            "relief": webp_path.stat().st_size,
            "contours": contours_path.stat().st_size,
            "structures": (out_dir / "structures.geojson").stat().st_size,
            "total": total_cell_bytes,
        },
        "budget_bytes": {"relief_max": args.max_webp_kb * 1024, "contours_max": args.max_contours_kb * 1024, "total_max": 450 * 1024},
        "render": {"width": webp_info["width"], "height": webp_info["height"], "contour_lines": contour_info["features"]},
    }
    if "validation" in info:
        meta["validation"] = info["validation"]
    (out_dir / "cell_meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    # Keep delta.tif for GIS use, remove bulky temporary files.
    shutil.rmtree(work, ignore_errors=True)
    log(f"Done: {out_dir} | relief {webp_info['bytes'] // 1024} KB, contours {contour_info['bytes'] // 1024} KB, total {total_cell_bytes // 1024} KB (budget 450 KB)")
    if total_cell_bytes > 450 * 1024:
        fail("Total cell size is above the 450 KB budget")
    return 0


if __name__ == "__main__":
    sys.exit(main())
