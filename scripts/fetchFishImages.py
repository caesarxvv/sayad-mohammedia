#!/usr/bin/env python3
"""
Prepare WebP images in public/img/fish/<ID>.webp for all 148 species
(126 shore + 22 offshore) and record Wikimedia attribution in CREDITS.json.
"""
import json
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from io import BytesIO
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "img" / "fish"
OUT_DIR.mkdir(parents=True, exist_ok=True)
UA = "SayadMohammedia/1.0 (https://masyad.site; info@masyad.site)"

def to_webp(img: Image.Image, dest: Path, max_w: int = 1000, quality: int = 80):
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA" if "transparency" in img.info else "RGB")
    w, h = img.size
    if w > max_w:
        nh = max(1, int(h * max_w / w))
        img = img.resize((max_w, nh), Image.Resampling.LANCZOS)
    img.save(dest, "WEBP", quality=quality, method=6)

def fetch_json(url: str):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=15) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            if "429" in str(e) and attempt < 2:
                time.sleep(1.5 * (attempt + 1))
                continue
            return None
    return None

def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()

def wiki_title_from_url(wiki_url: str, fallback: str) -> str:
    if wiki_url and "/wiki/" in wiki_url:
        return wiki_url.split("/wiki/", 1)[1].split("#", 1)[0]
    return fallback.replace(" ", "_")

def find_commons_image(query: str):
    q = urllib.parse.quote(query)
    url = (
        f"https://commons.wikimedia.org/w/api.php?action=query&generator=search"
        f"&gsrsearch={q}&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url|mime&iiurlwidth=1000&format=json"
    )
    data = fetch_json(url)
    if not data:
        return None
    pages = (data.get("query") or {}).get("pages") or {}
    for p in sorted(pages.values(), key=lambda x: x.get("index", 999)):
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = info.get("mime", "")
        if mime in ("image/jpeg", "image/png", "image/webp"):
            return info.get("thumburl") or info.get("url")
    return None

def process_species(item):
    cid, sci, en_name, wiki_url = item
    webp_path = OUT_DIR / f"{cid}.webp"
    jpg_path = OUT_DIR / f"{cid}.jpg"

    if webp_path.exists() and webp_path.stat().st_size > 500:
        return {"id": cid, "scientific": sci, "source": "cached-webp", "status": "ok"}

    if jpg_path.exists() and jpg_path.stat().st_size > 500:
        try:
            with Image.open(jpg_path) as im:
                to_webp(im, webp_path)
            return {"id": cid, "scientific": sci, "source": "local-jpg", "status": "ok"}
        except Exception:
            pass

    sci_clean = sci.split("/")[0].strip()
    title = wiki_title_from_url(wiki_url, sci_clean)
    for t in [title, urllib.parse.quote(sci_clean.replace(" ", "_"))]:
        summary = fetch_json(f"https://en.wikipedia.org/api/rest_v1/page/summary/{t}")
        if summary:
            img_info = summary.get("originalimage") or summary.get("thumbnail")
            if img_info and img_info.get("source"):
                try:
                    raw = fetch_bytes(img_info["source"])
                    with Image.open(BytesIO(raw)) as im:
                        to_webp(im, webp_path)
                    return {"id": cid, "scientific": sci, "source": "wikipedia", "imageUrl": img_info["source"], "status": "ok"}
                except Exception:
                    pass

    # Fallback: Wikimedia Commons image search by scientific name then English name
    for q in [sci_clean, en_name]:
        src = find_commons_image(q)
        if src:
            try:
                raw = fetch_bytes(src)
                with Image.open(BytesIO(raw)) as im:
                    to_webp(im, webp_path)
                return {"id": cid, "scientific": sci, "source": "wikimedia-commons", "imageUrl": src, "status": "ok"}
            except Exception:
                pass

    return {"id": cid, "scientific": sci, "source": "missing", "status": "missing"}

def main():
    coastal = json.loads((ROOT / "scripts" / "species.json").read_text(encoding="utf-8"))
    offshore = json.loads((ROOT / "scripts" / "offshore.json").read_text(encoding="utf-8"))

    tasks = []
    for c in coastal:
        f = c["fields"]
        tasks.append((f["ID"], f["Scientific"], f["EN"], f.get("Wiki", "")))
    for o in offshore:
        tasks.append((o["id"], o["scientific"], o["nameEn"], o.get("wiki", "")))

    results = []
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(process_species, t) for t in tasks]
        for fut in as_completed(futs):
            results.append(fut.result())

    results.sort(key=lambda x: x["id"])
    ok_count = sum(1 for r in results if r["status"] == "ok")
    missing = [r for r in results if r["status"] != "ok"]
    (OUT_DIR / "CREDITS.json").write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Done: {ok_count}/{len(results)} ok, {len(missing)} missing")
    for m in missing:
        print("MISSING:", m["id"], m["scientific"])

if __name__ == "__main__":
    main()
