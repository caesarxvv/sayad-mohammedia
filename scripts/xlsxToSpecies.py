#!/usr/bin/env python3
"""
Convert docs/Morocco_Coastal_Offshore_Fishing_Database.xlsx into:
  - scripts/species.json  (126 coastal/shore species)
  - scripts/offshore.json (22 offshore/industrial species)
  - scripts/methods.json  (18 shore methods & baits)
Preserves existing Arabic names from scripts/species.json where available.
"""
import json
import re
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
XLSX_PATH = ROOT / "docs" / "Morocco_Coastal_Offshore_Fishing_Database.xlsx"
OLD_SPECIES_PATH = ROOT / "scripts" / "species.json"

# Existing Arabic names + full coverage for new coastal (66) & offshore (22) species
AR_NAMES = {
    "SP-04": "شرغو كحل الراس",
    "SP-05": "باتاكلي / شرغو حلقي",
    "SP-06": "شرغو بوز / بيكاس",
    "SP-10": "بركيك / شوكة / دوراد رمادي",
    "SP-11": "باجو / بوخلالة",
    "SP-12": "بوخلالة / بزوق",
    "SP-13": "باجر / الفار",
    "SP-15": "دنتي أحدب / سما",
    "PR-06": "سيريول / ليمون",
    "PR-07": "باراكودا أوروبي / كراش",
    "PR-08": "بونيتو / بالاميدا",
    "PR-09": "بونيت صغير / تونين",
    "PR-10": "أزليم / كارانج أبيض",
    "PL-04": "بومخيط / سمكة الإبرة",
    "PL-05": "بالومين / بومبانو",
    "PL-07": "شيتون / سمك الرمل",
    "FL-02": "تيربو / بريل",
    "FL-03": "فليت / موسى",
    "DR-02": "كورب / غراب البحر",
    "SD-01": "روجي / سلطان إبراهيم",
    "RK-02": "بوخلالة الصخور",
    "RK-03": "حراشة / فيي",
    "RK-04": "عقرب البحر",
    "RK-08": "زلاميط / موران متوسطي",
    "CE-02": "بوتا / كلامار قصير الزعنفة",
    "SH-02": "أكريون / بوس بيي",
    "SH-03": "السكين / مهارة",
    "RS-03": "غيتار البحر الشائع",
    "SP-17": "باجر أحمر / زغلول",
    "SP-18": "شرغو سنغالي",
    "SP-19": "باجر منقط بالأزرق / بوبكر",
    "SP-20": "باجو أحمر / بيلوتي",
    "SP-21": "دنتي الكناري",
    "SP-22": "دنتي المغرب",
    "SP-23": "دنتي كبير العين",
    "SP-24": "مرمر الساحل الغربي / حنبل الداخلة",
    "SP-25": "مندول / بيكاريل",
    "PR-11": "باراكودا فم أصفر / ميرنا",
    "PR-12": "سيريولا ليمون",
    "PR-13": "كارانج أزرق",
    "PR-14": "شاخور ملكي",
    "PR-15": "كارانج كريفال",
    "PR-16": "شاخور المتوسط",
    "PR-17": "قرب السنغال",
    "PR-18": "سمكة القمر الأفريقية",
    "RK-09": "بوزنون / سمكة الضفدع",
    "RK-10": "ميرو أبيض / ثيوف",
    "RK-11": "ميرو باديش",
    "RK-12": "ميرو ملكي",
    "RK-13": "سيران بني",
    "RK-14": "عقرب البحر الصغير",
    "RK-15": "بوسيتا / غوبي الصخور",
    "RK-16": "غوبي عملاق",
    "RK-17": "غوبي أسود",
    "RK-18": "بليني الصخور",
    "RK-19": "بليني الطاووس",
    "RK-20": "جيريل الطاووس",
    "RK-21": "فيي كوكيت",
    "RK-22": "ببغاء البحر المتوسطي",
    "RK-23": "رازون / مشط البحر",
    "RK-24": "كستانيول المتوسط",
    "RK-25": "أبوجون / ملك الباربون",
    "RK-26": "حنش البحر / أنقليس أوروبي",
    "RK-27": "موتيل ثلاثي الشوارب",
    "RK-28": "سمكة الصخور اللاصقة",
    "PL-08": "بوري مذهب",
    "PL-09": "بوري كبير الشفاه",
    "PL-10": "بوري قافز",
    "PL-11": "شاخور أزرق",
    "PL-12": "لاتشا / سردينيلة مسطحة",
    "PL-13": "شابل / شابل شائع",
    "PL-14": "شابل كبير",
    "PL-15": "غروندان طائر",
    "FL-04": "صول السنغال / موسى",
    "FL-05": "صول الرمل / موسى الرمل",
    "FL-06": "موسى صغيرة / سيتو",
    "FL-07": "تيربو صغير / رومبو",
    "DR-03": "أومبرين الكناري / معزة",
    "SD-03": "غروندان بيرلون",
    "SD-04": "غروندان مخطط",
    "SD-05": "عقرب أبيض / أورانوسكوب",
    "SD-06": "بلام / فيف منقط",
    "SD-07": "بورو / دياغرام",
    "SD-08": "رونكادور",
    "SD-09": "تاكو شائع",
    "SD-10": "دراغوني القيثارة",
    "RS-04": "رايا شائكة / رايا بوكلي",
    "RS-05": "رايا برونيت",
    "RS-06": "رعادة / طوربيد مرمري",
    "RS-07": "نسر البحر الشائع",
    "RS-08": "غيتار البحر",
    "RS-09": "كلب البحر / قرش توب",
    "RS-10": "روسيت كبيرة",
    "RS-11": "كلب البحر المنقط",
    # Offshore 22
    "OFF-01": "التونة الحمراء الأطلسية",
    "OFF-02": "سمكة السيف / إسبادا",
    "OFF-03": "ميرلان أوروبي / كولا",
    "OFF-04": "سيف البحر الأسود",
    "OFF-05": "بودروا / سمكة الراهب",
    "OFF-06": "أشوبا / أنشوفة أوروبية",
    "OFF-07": "ماكرو أطلسي / كابايلا",
    "OFF-08": "بوخوخ / سان بيير",
    "OFF-09": "ميرو الأعماق",
    "OFF-10": "القرش الأزرق",
    "OFF-11": "قرش ماكو قصير الزعنفة",
    "OFF-12": "قمرون وردي أعماق",
    "OFF-13": "لانغوستين / جراد البحر النرويجي",
    "OFF-14": "سردينيلة مستديرة / لاتشا",
    "OFF-15": "تونة بيضاء / ألباكور",
    "OFF-16": "تونة كبيرة العين",
    "OFF-17": "تونة ليستاو / بونيتا",
    "OFF-18": "تونة صفراء الزعنفة",
    "OFF-19": "سيف البحر الفضي",
    "OFF-20": "عقرب الأعماق",
    "OFF-21": "براما / كستانيول كبيرة",
    "OFF-22": "مارلين أبيض",
}

def clean(v):
    if v is None:
        return ""
    return str(v).strip()

def extract_arabic(darija_raw, code):
    if code in AR_NAMES:
        return AR_NAMES[code]
    m = re.search(r"[\u0600-\u06FF][\u0600-\u06FF\s/]+", darija_raw)
    if m:
        return m.group(0).strip()
    return darija_raw

def main():
    # Load existing arabic names from previous species.json if present
    existing_ar = {}
    if OLD_SPECIES_PATH.exists():
        try:
            old_data = json.loads(OLD_SPECIES_PATH.read_text(encoding="utf-8"))
            for item in old_data:
                fields = item.get("fields", {})
                cid = fields.get("ID")
                darija = fields.get("Darija", "")
                m = re.search(r"\(([^)]*[\u0600-\u06FF][^)]*)\)", darija)
                if cid and m:
                    existing_ar[cid] = m.group(1).strip()
        except Exception:
            pass

    wb = openpyxl.load_workbook(XLSX_PATH, read_only=True, data_only=True)

    # 1. Coastal Species (126)
    ws0 = wb.worksheets[0]
    rows0 = list(ws0.iter_rows(values_only=True))
    coastal = []
    for r in rows0[1:]:
        if not r or not r[0]:
            continue
        code = clean(r[0])
        cat = clean(r[2])
        en = clean(r[3])
        darija = clean(r[4])
        fr = clean(r[5])
        sci = clean(r[6])
        coast = clean(r[7])
        habitat = clean(r[8])
        depth = clean(r[9])
        zones = clean(r[10])
        methods = clean(r[11])
        rig = clean(r[12])
        baits = clean(r[13])
        peak = clean(r[14])
        time_day = clean(r[15])
        tide = clean(r[16])
        swell = clean(r[17])
        clarity = clean(r[18])
        temp = clean(r[19])
        wind = clean(r[20])
        safety = clean(r[21])
        wiki = clean(r[22])
        boat_warn = clean(r[23])
        min_size = clean(r[24])
        suitability = float(r[25]) if r[25] is not None else 0.7
        extra = clean(r[26])
        env_vars = clean(r[27])

        ar = existing_ar.get(code) or extract_arabic(darija, code)
        darija_clean = re.sub(r"\s*\([^)]*\)\s*", "", darija).strip() or darija

        # Build concise 2-3 sentence EN / FR / AR encyclopedia intro
        desc_en = f"{en} ({sci}) is found along {coast.lower()} in {habitat.lower()} at depths of {depth}."
        if extra:
            desc_en += f" {extra}"
        elif methods:
            desc_en += f" Target it from shore using {methods.lower()}."

        desc_fr = f"{fr} ({sci}) fréquente {coast.lower()} sur des fonds de type {habitat.lower()} entre {depth}."
        if methods:
            desc_fr += f" Techniques recommandées : {methods}."
        if peak:
            desc_fr += f" Meilleure période : {peak}."

        desc_ar = f"يُعد {ar} ({sci}) من الأنواع الساحلية المنتشرة في المغرب ضمن {habitat} على أعماق {depth}."
        if methods:
            desc_ar += f" يُصاد من الشاطئ بطرق {methods}."
        if peak:
            desc_ar += f" ذروة النشاط: {peak}."

        coastal.append({
            "id": code,
            "availability": "shore",
            "fields": {
                "ID": code,
                "Category": cat,
                "EN": en,
                "FR": fr,
                "Darija": darija_clean,
                "AR": ar,
                "Scientific": sci,
                "Coast": coast,
                "Habitat": habitat,
                "Depth": depth,
                "Hotspots": zones,
                "Techniques": methods,
                "Rig": rig,
                "Baits/Lures": baits,
                "Peak": peak,
                "Time": time_day,
                "Tide": tide,
                "Swell": swell,
                "Clarity": clarity,
                "Temp": temp,
                "Wind/Baro": wind,
                "Safety": safety,
                "Wiki": wiki,
                "BoatWarning": boat_warn,
                "MinSize": min_size,
                "Suitability": suitability,
                "Extra": extra,
                "EnvVars": env_vars,
                "DescEn": desc_en,
                "DescFr": desc_fr,
                "DescAr": desc_ar,
            },
        })

    # 2. Offshore & Industrial Species (22)
    ws1 = wb.worksheets[1]
    rows1 = list(ws1.iter_rows(values_only=True))
    offshore = []
    for r in rows1[1:]:
        if not r or not r[0]:
            continue
        code = clean(r[0])
        reason = clean(r[2]) or "Boat/Offshore"
        cat = clean(r[3])
        en = clean(r[4])
        fr = clean(r[5])
        darija = clean(r[6])
        sci = clean(r[7])
        depth = clean(r[8])
        method = clean(r[9])
        zones = clean(r[10])
        legal = clean(r[11])
        wiki = clean(r[12])
        ar = AR_NAMES.get(code, darija)

        desc_en = f"{en} ({sci}) is an offshore/deep-water species inhabiting {depth} off the Moroccan coast ({zones}). Not accessible from shore; caught via {method.lower()}."
        desc_fr = f"{fr} ({sci}) est une espèce hauturière vivant entre {depth} au large du Maroc ({zones}). Non accessible du bord ; pêchée via {method.lower()}."
        desc_ar = f"{ar} ({sci}) نوع أعماق وبحار مفتوحة يعيش على عمق {depth} قبالة السواحل المغربية ({zones}) ولا يُصاد من الشاطئ."

        offshore.append({
            "id": code,
            "availability": "offshore",
            "reason": reason,
            "category": cat,
            "nameEn": en,
            "nameFr": fr,
            "nameDarija": darija,
            "nameAr": ar,
            "scientific": sci,
            "depth": depth,
            "method": method,
            "zones": [z.strip() for z in re.split(r"[,;]", zones) if z.strip()],
            "legalNotes": legal,
            "wiki": wiki,
            "description": {"en": desc_en, "fr": desc_fr, "ar": desc_ar},
        })

    # 3. Shore Methods & Baits (18)
    ws2 = wb.worksheets[2]
    rows2 = list(ws2.iter_rows(values_only=True))
    methods = []
    for r in rows2[1:]:
        if not r or not r[0]:
            continue
        methods.append({
            "method": clean(r[0]),
            "targetSpecies": clean(r[1]),
            "gearRig": clean(r[2]),
            "environments": clean(r[3]),
            "idealConditions": clean(r[4]),
            "tips": clean(r[5]),
        })

    (ROOT / "scripts" / "species.json").write_text(json.dumps(coastal, indent=2, ensure_ascii=False), encoding="utf-8")
    (ROOT / "scripts" / "offshore.json").write_text(json.dumps(offshore, indent=2, ensure_ascii=False), encoding="utf-8")
    (ROOT / "scripts" / "methods.json").write_text(json.dumps(methods, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {len(coastal)} coastal, {len(offshore)} offshore, {len(methods)} methods")

if __name__ == "__main__":
    main()
