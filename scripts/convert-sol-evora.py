"""Convert the official Sol de Évora GeoPackage into web geometry.

Usage: python scripts/convert-sol-evora.py path/to/Volume3-Parte2.zip

Source: EIA AIA 3924, Volume 3 (Anexos Técnicos, Parte 2), Anexo C —
GeoPackage, file D02_W24038_ImplantacaoProjeto.gpkg (EPSG:3763).
Requires pyproj and shapely (scripts/requirements-geo.txt).

Panel tables (25 090 polygons) and other repeated elements are dissolved
into one feature per nucleus/layer; outlines are simplified with the
tolerance recorded in each feature's properties so the map stays light.
Areas and lengths in the properties are measured on the official
EPSG:3763 geometry before simplification.

The individual panel tables are also exported unsimplified to
assets/data/sol-evora-mesas.json for close-zoom display: each table is a
rectangle (2.38 x 37.66 m) stored as integer microdegrees
[lon, lat, dlon2, dlat2, dlon3, dlat3, dlon4, dlat4], corners in the
official ring order, so the file stays light without deforming tables.
"""
import hashlib
import json
import sqlite3
import sys
import tempfile
import zipfile
from pathlib import Path

from pyproj import Transformer
from shapely import force_2d, from_wkb, get_coordinates, set_precision
from shapely.geometry import mapping
from shapely.ops import transform, unary_union

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = Path(sys.argv[1])
GPKG_NAME = "Volume3-AnexosTecnicos/Anexo_C-GeoPackage/D02_W24038_ImplantacaoProjeto.gpkg"
LAYOUT = "SolEvora_Layout_poly_260924"
TO_WGS84 = Transformer.from_crs(3763, 4326, always_xy=True)


def read_geometry(blob):
    """GeoPackage binary header (magic, version, flags, srs, envelope) + WKB."""
    assert blob[:2] == b"GP"
    envelope_sizes = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}
    offset = 8 + envelope_sizes[(blob[3] >> 1) & 0b111]
    return force_2d(from_wkb(bytes(blob[offset:])))


def round_coords(geometry):
    return set_precision(geometry, 1e-6)


features = []


def add_feature(feature_id, label, source_table, geometries, simplify_m=0.0, extra=None, closing_m=0.0):
    if not geometries:
        raise ValueError(f"No geometries for {feature_id}")
    official = unary_union(geometries)
    assert official.is_valid and not official.is_empty, feature_id
    # Morphological closing merges the 25 090 panel tables into field blocks
    # for display; the envelope includes spacing between rows and is labelled
    # as derived geometry wherever it is shown.
    display = official.buffer(closing_m).buffer(-closing_m) if closing_m else official
    simplified = display.simplify(simplify_m, preserve_topology=True) if simplify_m else display
    assert simplified.is_valid and not simplified.is_empty, feature_id
    converted = round_coords(transform(TO_WGS84.transform, simplified))
    properties = {
        "layer": feature_id,
        "label": label,
        "source_table": source_table,
        "source_feature_count": len(geometries),
        "area_ha_epsg3763": round(official.area / 10000, 4),
        "length_km_epsg3763": round(official.length / 1000, 4),
        "simplification_m": simplify_m,
        "derived_closing_m": closing_m,
        "display_area_ha_epsg3763": round(simplified.area / 10000, 4),
        "source_vertex_count": int(sum(len(get_coordinates(g)) for g in geometries)),
        "output_vertex_count": int(len(get_coordinates(converted))),
    }
    if extra:
        properties.update(extra)
    features.append({
        "type": "Feature",
        "id": feature_id,
        "properties": properties,
        "geometry": mapping(converted),
    })
    print(feature_id, properties["source_feature_count"],
          f"{properties['area_ha_epsg3763']} ha",
          f"{properties['length_km_epsg3763']} km",
          f"verts {properties['source_vertex_count']}->{properties['output_vertex_count']}")


with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile(ARCHIVE) as archive:
        names = [n for n in archive.namelist() if n.endswith("D02_W24038_ImplantacaoProjeto.gpkg")]
        assert len(names) == 1, names
        gpkg_path = Path(archive.extract(names[0], tmp))
    connection = sqlite3.connect(f"file:{gpkg_path}?mode=ro", uri=True)
    cursor = connection.cursor()

    def load(table, where="", params=()):
        rows = cursor.execute(f'SELECT Shape FROM "{table}" {where}', params).fetchall()
        return [read_geometry(row[0]) for row in rows if row[0]]

    nuclei = [
        ("central", "Núcleo Central", "Central solar - núcleo central"),
        ("norte", "Núcleo Norte", "Central solar - núcleo norte"),
        ("este", "Núcleo Este", "Central solar - núcleo este"),
    ]
    mesas = []
    mesas_area_m2 = 0.0
    mesas_by_nucleus = {}
    for slug, label, project2 in nuclei:
        add_feature(
            f"vedacao-{slug}", f"Vedação — {label}", LAYOUT,
            load(LAYOUT, "WHERE Legenda='Vedação' AND Projeto_2=? AND Notas<>'BESS'", (project2,)),
            simplify_m=2.0,
        )
        tables = load(LAYOUT, "WHERE Legenda='Módulos fotovoltaicos' AND Projeto_2=?", (project2,))
        add_feature(
            f"modulos-{slug}", f"Blocos de módulos (derivado) — {label}", LAYOUT,
            tables, simplify_m=2.0, closing_m=5.0,
        )
        mesas_by_nucleus[slug] = len(tables)
        for table in tables:
            parts = list(table.geoms) if table.geom_type == "MultiPolygon" else [table]
            assert len(parts) == 1 and not parts[0].interiors, slug
            corners = list(parts[0].exterior.coords)
            assert len(corners) == 5 and corners[0] == corners[-1], slug
            mesas_area_m2 += table.area
            micro = []
            for x, y in corners[:4]:
                lon, lat = TO_WGS84.transform(x, y)
                micro.append((round(lon * 1e6), round(lat * 1e6)))
            row = [micro[0][0], micro[0][1]]
            for lon_e6, lat_e6 in micro[1:]:
                row += [lon_e6 - micro[0][0], lat_e6 - micro[0][1]]
            mesas.append(row)
    print("mesas", len(mesas), mesas_by_nucleus, f"{mesas_area_m2 / 10000:.4f} ha")

    add_feature("vedacao-bess", "Vedação — Núcleo BESS", LAYOUT,
                load(LAYOUT, "WHERE Legenda='Vedação' AND Notas='BESS'"), simplify_m=1.0)
    add_feature("bess-contentores", "Contentores de baterias (160)", LAYOUT,
                load(LAYOUT, "WHERE Legenda='Baterias'"))
    add_feature("cortina-arborea", "Cortina arbórea", LAYOUT,
                load(LAYOUT, "WHERE Legenda='Cortina arbórea'"), simplify_m=3.0)
    add_feature("estaleiros", "Estaleiros (temporários)", LAYOUT,
                load(LAYOUT, "WHERE Legenda='Estaleiros'"), simplify_m=2.0)

    for feature_id, label, note in [
        ("subestacao-sol-evora", "Subestação Elevadora Sol de Évora (30/60/400 kV)", "Subestação Sol de Évora"),
        ("subestacao-morgada", "Subestação Elevadora da Morgada (30/60 kV)", "Subestação da Morgada"),
    ]:
        add_feature(feature_id, label, LAYOUT,
                    load(LAYOUT, "WHERE Legenda='Subestação elevadora' AND Notas=?", (note,)))
    add_feature("subestacao-divor", "Subestação do Divor (REN, existente)", "SubestacaoDivor",
                load("SubestacaoDivor"))

    add_feature("linha-60kv", "Linha elétrica aérea de 60 kV", "Linha_60kv_260924",
                load("Linha_60kv_260924"), simplify_m=2.0)
    add_feature("linha-400kv", "Linha elétrica aérea de 400 kV", "Linha_400kv_Edit_Eixo_260924",
                load("Linha_400kv_Edit_Eixo_260924"), simplify_m=2.0)

    # Tower points keep their official numbering/heights as separate features.
    for row in cursor.execute(
            'SELECT Shape, Nbr, altura_m, Concelho FROM "LinhaApoios_60kv_260924" ORDER BY CAST(Nbr AS INTEGER)'):
        geometry = read_geometry(row[0])
        converted = round_coords(transform(TO_WGS84.transform, geometry))
        features.append({
            "type": "Feature", "id": f"apoio-60kv-{row[1]}",
            "properties": {"layer": "apoios-60kv", "label": f"Apoio {row[1]} da linha de 60 kV",
                           "source_table": "LinhaApoios_60kv_260924",
                           "height_m": row[2], "municipality": row[3]},
            "geometry": mapping(converted),
        })
    for row in cursor.execute(
            'SELECT Shape, Text, Altura_m FROM "LinhaApoios_400kv_260924"'):
        geometry = read_geometry(row[0])
        converted = round_coords(transform(TO_WGS84.transform, geometry))
        features.append({
            "type": "Feature", "id": f"apoio-400kv-{row[1]}",
            "properties": {"layer": "apoios-400kv", "label": f"Apoio/pórtico {row[1]} da linha de 400 kV",
                           "source_table": "LinhaApoios_400kv_260924", "height_m": row[2]},
            "geometry": mapping(converted),
        })

    add_feature("area-desmatacao", "Área de desmatação dos módulos", "AreaDesmatar_10m_Edit_260929",
                load("AreaDesmatar_10m_Edit_260929"), simplify_m=10.0)
    add_feature("area-estudo-500m", "Área de estudo (buffer de 500 m)", "AE_251001",
                load("AE_251001"), simplify_m=10.0)
    connection.close()

mesas_payload = json.dumps({
    "count": len(mesas),
    "area_ha_epsg3763": round(mesas_area_m2 / 10000, 4),
    "count_by_nucleus": mesas_by_nucleus,
    "source_table": LAYOUT,
    "source_filter": "Legenda='Módulos fotovoltaicos'",
    "encoding": ("Each mesa: [lon, lat, dlon2, dlat2, dlon3, dlat3, dlon4, dlat4] "
                 "in integer microdegrees (EPSG:4326); corners in official ring "
                 "order, unsimplified, rounded to 1e-6 degrees."),
    "mesas": mesas,
}, ensure_ascii=False, separators=(",", ":"))
(ROOT / "assets/data/sol-evora-mesas.json").write_text(mesas_payload + "\n", encoding="utf-8")
print("mesas json bytes", len(mesas_payload))

collection = {"type": "FeatureCollection", "features": features}
payload = json.dumps(collection, ensure_ascii=False, separators=(",", ":"))
(ROOT / "assets/data/sol-evora.geojson").write_text(payload + "\n", encoding="utf-8")
(ROOT / "assets/js/sol-evora-geometry.js").write_text(
    "// Generated by scripts/convert-sol-evora.py; official EIA geometry, EPSG:4326.\n"
    "// Source and simplification: assets/data/sol-evora-provenance.json.\n"
    f"const SOL_EVORA_GEOMETRY = {payload};\n", encoding="utf-8")
metadata = {
    "verified_on": "2026-12-23",
    "process": "AIA 3924 — Central Fotovoltaica Sol de Évora",
    "consultation_url": "https://participa.pt/pt/consulta/central-fotovoltaica-sol-de-evora",
    "source_document": "EIA Volume 3 — Anexos Técnicos (Parte 2), Anexo C — GeoPackage",
    "source_file_in_archive": GPKG_NAME,
    "archive_sha256": hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(),
    "source_crs": "EPSG:3763",
    "output_crs": "EPSG:4326",
    "coordinate_rounding_decimals": 6,
    "panel_tables_file": "assets/data/sol-evora-mesas.json",
    "panel_tables_count": len(mesas),
    "panel_tables_area_ha_epsg3763": round(mesas_area_m2 / 10000, 4),
    "panel_tables_count_by_nucleus": mesas_by_nucleus,
    "note": ("Panel tables dissolved per nucleus/layer into a derived envelope "
             "for far zoom, and exported individually, unsimplified, in "
             "sol-evora-mesas.json for close zoom. Outline simplification "
             "tolerance recorded per feature. Areas/lengths measured on "
             "official EPSG:3763 geometry before simplification. "
             "Fence polygons total 912.26 ha, matching the 912.25 ha in the "
             "non-technical summary (RNT, Tabela 3.1 and section 3.2.1)."),
}
(ROOT / "assets/data/sol-evora-provenance.json").write_text(
    json.dumps(metadata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("features", len(features), "geojson bytes", len(payload))
