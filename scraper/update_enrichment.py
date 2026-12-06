"""
Idempotently tops up TDP-main/data/commodity_enrichment.json to 40/40
exact APEDA commodity coverage plus flagship Spices/Tea/MPEDA entries.
"""

from __future__ import annotations

import json
from pathlib import Path


ENRICHMENT_PATH = (
    Path(__file__).resolve().parents[1]
    / "TDP-main"
    / "data"
    / "commodity_enrichment.json"
)

NEW_COMMODITIES = [
    # --- Remaining 11 APEDA Commodities (brings APEDA coverage to 40/40) ---
    {
        "key": "cashew kernel",
        "aliases": ["cashew kernels"],
        "hs4": "0801",
        "hs6Examples": ["08013210", "08013220"],
        "topStates": ["Maharashtra", "Kerala", "Andhra Pradesh", "Odisha", "Karnataka"],
        "odopDistricts": ["Sindhudurg (MH)", "Kollam (KL)", "Srikakulam (AP)"],
        "giTags": ["Goan Cashew (Kaju)", "Vengurla Cashew"],
        "peakSeason": "Mar–Jun",
        "spsNote": "Aflatoxin and moisture (<5%) limits, CEPCI quality grading, and nitrogen-flushed vacuum export packs required.",
        "rodtepNote": "Eligible under HS 080132 (shelled cashew kernels).",
        "summary": "Processed whole and split Indian cashew kernels valued in global snacking, bakery, and retail markets."
    },
    {
        "key": "cashew nuts fresh dried in shell",
        "aliases": ["raw cashew nuts", "cashew in shell"],
        "hs4": "0801",
        "hs6Examples": ["08013100"],
        "topStates": ["Maharashtra", "Odisha", "Andhra Pradesh", "Karnataka", "Goa"],
        "odopDistricts": ["Sindhudurg (MH)", "Koraput (OD)", "North Goa (GA)"],
        "giTags": ["Goan Cashew (Kaju)"],
        "peakSeason": "Mar–May",
        "spsNote": "Phytosanitary certificate, moisture limits, and quarantine fumigation against storage pests.",
        "rodtepNote": "Verify HS 08013100 eligibility on Indian Trade Portal.",
        "summary": "Raw in-shell cashew nuts harvested across India's Konkan, Malabar, and coastal Andhra–Odisha belts."
    },
    {
        "key": "cashew nuts roasted value added",
        "aliases": ["roasted cashew", "value added cashew"],
        "hs4": "2008",
        "hs6Examples": ["20081910"],
        "topStates": ["Kerala", "Maharashtra", "Karnataka", "Goa"],
        "odopDistricts": ["Kollam (KL)", "Dakshina Kannada (KA)", "Sindhudurg (MH)"],
        "giTags": ["Goan Cashew (Kaju)"],
        "peakSeason": "Year-round",
        "spsNote": "FSSAI export license, HACCP/BRC compliance, peroxide stability, and tree-nut allergen labeling.",
        "rodtepNote": "Eligible under HS 20081910 (roasted/salted value-added cashew nuts).",
        "summary": "Higher-realization roasted, salted, and flavored cashew kernels processed in Kollam, Mangaluru, and Goa hubs."
    },
    {
        "key": "cashew shell liquid cnsl",
        "aliases": ["cashew shell liquid", "cnsl"],
        "hs4": "1302",
        "hs6Examples": ["13021919", "13021990"],
        "topStates": ["Kerala", "Maharashtra", "Tamil Nadu", "Andhra Pradesh", "Karnataka"],
        "odopDistricts": ["Kollam (KL)", "Cuddalore (TN)", "Dakshina Kannada (KA)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "Industrial cardanol/CNSL shipment: requires MSDS, viscosity/moisture COA, and hazardous-cargo drum labeling.",
        "rodtepNote": "Eligible under HS 130219 (cashew nutshell liquid).",
        "summary": "Natural phenolic resin extracted from cashew shells for brake linings, friction dusts, marine coatings, and industrial polymers."
    },
    {
        "key": "animal casings",
        "aliases": ["sheep casings", "animal casing"],
        "hs4": "0504",
        "hs6Examples": ["05040010", "05040020"],
        "topStates": ["Uttar Pradesh", "Maharashtra", "Telangana", "West Bengal", "Tamil Nadu"],
        "odopDistricts": ["Aligarh (UP)", "Meerut (UP)", "Hyderabad (TS)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "APEDA/EIC-approved casing establishment, veterinary health certificate, and strict EU/destination sanitary clearance.",
        "rodtepNote": "Eligible under HS 050400 (salted/preserved natural casings).",
        "summary": "Natural salted sheep, goat, and cattle casings processed under veterinary supervision for European and Middle Eastern food processors."
    },
    {
        "key": "other oil cake solid resdus",
        "aliases": ["other oil cake", "oil cake solid residues", "oilcake"],
        "hs4": "2306",
        "hs6Examples": ["230690", "230400", "230500"],
        "topStates": ["Madhya Pradesh", "Gujarat", "Rajasthan", "Maharashtra"],
        "odopDistricts": ["Indore (MP)", "Rajkot (GJ)", "Kota (RJ)"],
        "giTags": [],
        "peakSeason": "Nov–Apr",
        "spsNote": "Non-GMO certification, aflatoxin/mycotoxin limits, Salmonella-free animal-feed lab certificates, and moisture <12%.",
        "rodtepNote": "Eligible under Chapter 23 oilcake and deoiled meal subheadings.",
        "summary": "Protein-rich deoiled meals and solid oilseed residues supplying poultry, cattle, and aquaculture feed mills across Asia."
    },
    {
        "key": "albumin eggs milk",
        "aliases": ["albumin eggs and milk", "egg albumin", "albumin"],
        "hs4": "3502",
        "hs6Examples": ["35021100", "35022000"],
        "topStates": ["Tamil Nadu", "Telangana", "Maharashtra", "Andhra Pradesh"],
        "odopDistricts": ["Namakkal (TN)", "Hyderabad (TS)", "Pune (MH)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "EIC-approved egg/dairy processing plant, Salmonella and Enterobacteriaceae testing, and veterinary health certificate.",
        "rodtepNote": "Eligible under HS 350211 (dried egg albumin) and 350220 (milk albumin).",
        "summary": "Spray-dried egg white and milk albumin protein powders serving global bakery, confectionery, and sports-nutrition buyers."
    },
    {
        "key": "casein",
        "aliases": ["caseinates"],
        "hs4": "3501",
        "hs6Examples": ["35011000", "35019000"],
        "topStates": ["Gujarat", "Maharashtra", "Punjab", "Uttar Pradesh"],
        "odopDistricts": ["Anand (GJ)", "Mehsana (GJ)", "Pune (MH)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "EIC-registered dairy plant, heavy-metal and antibiotic-residue testing, and food/industrial-grade COA.",
        "rodtepNote": "Eligible under HS 35011000 (casein and caseinates).",
        "summary": "High-purity milk protein casein manufactured in India's Gujarat–Maharashtra–Punjab dairy belt for US and European buyers."
    },
    {
        "key": "others betel leaves nuts",
        "aliases": ["betel leaves", "betel leaves and nuts", "areca nut"],
        "hs4": "1404",
        "hs6Examples": ["14049040", "08028010"],
        "topStates": ["West Bengal", "Karnataka", "Assam", "Uttar Pradesh", "Kerala"],
        "odopDistricts": ["Purba Medinipur (WB)", "Varanasi (UP)", "Shimoga (KA)"],
        "giTags": ["Banarasi Paan", "Magahi Paan", "Tirur Betel Leaf", "Sirsi Supari"],
        "peakSeason": "Year-round",
        "spsNote": "Strict EU/UK Salmonella and pesticide MRL lab clearance mandatory for fresh betel leaves alongside phytosanitary inspection.",
        "rodtepNote": "Check HS 14049040 (betel leaves) and 080280 (areca nuts) on Indian Trade Portal.",
        "summary": "Specialty horticultural exports led by GI-tagged Indian betel leaves and graded areca nuts shipped to UK, Gulf, and South Asian markets."
    },
    {
        "key": "processed meat",
        "aliases": ["prepared meat"],
        "hs4": "1602",
        "hs6Examples": ["16025000", "16023200"],
        "topStates": ["Maharashtra", "Uttar Pradesh", "Telangana", "Punjab"],
        "odopDistricts": ["Thane (MH)", "Aligarh (UP)", "Hyderabad (TS)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "APEDA-registered processing plant, HACCP/ISO 22000, veterinary and Halal certification, and validated cold chain.",
        "rodtepNote": "Eligible under Chapter 16 prepared and preserved meat lines.",
        "summary": "Value-added cooked, marinated, and ready-to-cook meat preparations exported from APEDA-approved facilities."
    },
    {
        "key": "other meat",
        "aliases": ["edible offal"],
        "hs4": "0208",
        "hs6Examples": ["02089090", "02062900"],
        "topStates": ["Uttar Pradesh", "Maharashtra", "Telangana", "Punjab"],
        "odopDistricts": ["Aligarh (UP)", "Aurangabad (MH)", "Ranga Reddy (TS)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "APEDA-registered abattoir, veterinary health certificate, and destination sanitary import permit.",
        "rodtepNote": "Check applicable Chapter 02 tariff lines on Indian Trade Portal.",
        "summary": "Specialty meat cuts and edible offals exported under APEDA veterinary compliance to MENA and Southeast Asian destinations."
    },
    # --- Flagship Multi-Board Commodities (Spices Board / Tea Board / MPEDA) ---
    {
        "key": "chilli",
        "aliases": ["chillies", "red chilli", "dried chilli"],
        "hs4": "0904",
        "hs6Examples": ["09042110", "09042211"],
        "topStates": ["Andhra Pradesh", "Telangana", "Madhya Pradesh", "Karnataka"],
        "odopDistricts": ["Guntur (AP)", "Khammam (TS)", "Haveri (KA)"],
        "giTags": ["Guntur Sannam Chilli", "Byadagi Chilli", "Bhiwapur Chilli"],
        "peakSeason": "Feb–Jun",
        "spsNote": "Spices Board mandatory testing for aflatoxin, Sudan dye, ethylene oxide (EtO), and pesticide MRLs.",
        "rodtepNote": "Eligible under HS 090421 / 090422.",
        "summary": "India's highest-earning spice export, anchored by Guntur and Byadagi varieties for China, Thailand, Sri Lanka, and the US."
    },
    {
        "key": "cumin",
        "aliases": ["cumin seed", "jeera"],
        "hs4": "0909",
        "hs6Examples": ["09093129", "09093200"],
        "topStates": ["Gujarat", "Rajasthan"],
        "odopDistricts": ["Mehsana/Unjha (GJ)", "Jodhpur (RJ)", "Barmer (RJ)"],
        "giTags": ["Unjha Cumin Cluster"],
        "peakSeason": "Mar–Jul",
        "spsNote": "Spices Board purity grading, volatile-oil specs, pyrrolizidine alkaloid (PA) and EU/US MRL compliance.",
        "rodtepNote": "Eligible under HS 090931 / 090932.",
        "summary": "Global cumin benchmark traded via Gujarat's Unjha mandi and Western Rajasthan's arid jeera belt."
    },
    {
        "key": "turmeric",
        "aliases": ["haldi"],
        "hs4": "0910",
        "hs6Examples": ["09103010", "09103030"],
        "topStates": ["Maharashtra", "Telangana", "Tamil Nadu", "Meghalaya", "Odisha"],
        "odopDistricts": ["Sangli (MH)", "Nizamabad (TS)", "Erode (TN)", "Kandhamal (OD)"],
        "giTags": ["Erode Manjal", "Sangli Turmeric", "Kandhamal Haldi", "Lakadong Turmeric"],
        "peakSeason": "Feb–Jun",
        "spsNote": "Curcumin % assay, lead-chromate-free verification, heavy metals, and Spices Board export clearance.",
        "rodtepNote": "Eligible under HS 091030.",
        "summary": "Whole fingers, bulbs, and high-curcumin turmeric powder led by GI-tagged Erode, Sangli, and Meghalaya Lakadong varieties."
    },
    {
        "key": "tea",
        "aliases": ["black tea", "green tea", "indian tea"],
        "hs4": "0902",
        "hs6Examples": ["09024020", "09023020", "09021020"],
        "topStates": ["Assam", "West Bengal", "Tamil Nadu", "Kerala", "Himachal Pradesh"],
        "odopDistricts": ["Dibrugarh (AS)", "Darjeeling (WB)", "Nilgiris (TN)", "Kangra (HP)"],
        "giTags": ["Darjeeling Tea", "Assam Orthodox Tea", "Nilgiri Orthodox", "Kangra Tea"],
        "peakSeason": "Apr–Nov",
        "spsNote": "Tea Board exporter registration, EU/Russia MRL residue limits, and GI origin certification for Darjeeling/Assam Orthodox.",
        "rodtepNote": "Eligible under HS 0902 (orthodox, CTC, and value-added packet teas).",
        "summary": "Orthodox, CTC, and specialty GI Indian teas exported across UAE, Russia, Iran, UK, and the United States."
    },
    {
        "key": "frozen shrimp",
        "aliases": ["shrimp", "vannamei shrimp", "prawns"],
        "hs4": "0306",
        "hs6Examples": ["03061720", "03061790"],
        "topStates": ["Andhra Pradesh", "Gujarat", "West Bengal", "Odisha", "Tamil Nadu"],
        "odopDistricts": ["West Godavari (AP)", "Visakhapatnam (AP)", "Gir Somnath/Veraval (GJ)"],
        "giTags": [],
        "peakSeason": "Year-round",
        "spsNote": "MPEDA + EIC pre-shipment antibiotic-residue testing (nitrofurans, chloramphenicol), BAP/ASC aquaculture traceability, and US/EU approval.",
        "rodtepNote": "Eligible under HS 030617 (frozen Vannamei and Black Tiger shrimp).",
        "summary": "India's largest marine export by value, driven by Andhra Pradesh's Vannamei aquaculture corridor serving the US, China, EU, and Japan."
    }
]


def main() -> None:
    data = json.loads(ENRICHMENT_PATH.read_text(encoding="utf-8"))
    existing = data.get("commodities", [])
    by_key = {item["key"].strip().lower(): idx for idx, item in enumerate(existing)}

    added = 0
    updated = 0
    for entry in NEW_COMMODITIES:
        k = entry["key"].strip().lower()
        if k in by_key:
            existing[by_key[k]] = entry
            updated += 1
        else:
            existing.append(entry)
            by_key[k] = len(existing) - 1
            added += 1

    data["version"] = 2
    data["commodities"] = existing
    ENRICHMENT_PATH.write_text(
        json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(
        f"Updated {ENRICHMENT_PATH}: {added} added, {updated} refreshed, "
        f"{len(existing)} total commodity profiles."
    )


if __name__ == "__main__":
    main()