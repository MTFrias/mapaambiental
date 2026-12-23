"""Convert the official LAV Porto-Valença-Vigo (Lote 1B) GIS annex to web geometry.

Usage: python scripts/convert-lav-porto-vigo.py path/to/anexo10-sig-kmz.zip

Source: EIA AIA 3964, Anexo 10 - Ficheiros SIG e KMZ
(PF224B_AMB-EP-10-01-03-AT-10-SIG-KMZ.zip), downloaded from the Participa
public consultation. Requires pyproj and shapely (scripts/requirements-geo.txt).

The two alignment axes are the longest TRA-H-GTR_Eixo features of the
official 02-Tracados.gpkg (EPSG:3763). The environmentally most favourable
corridor is a composition, by the site, of official axis segments cut at the
chainages in Quadro 2 of the non-technical summary (B1 + A2 + A3 + A4 + A5 +
B6); it is labelled as derived wherever it is shown. Station and structure
points come from the official label layers (Sol A/B Txt OAE). Acoustic
barriers come from 10-Ambiente_Sonoro.gpkg and the 400 m study buffers from
01-Area_Estudo.gpkg. Lengths in the properties are measured on the official
EPSG:3763 geometry before simplification.
"""
import hashlib
import json
import sqlite3
import sys
import tempfile
import zipfile
from pathlib import Path

from pyproj import Transformer
from shapely import force_2d, from_wkb, set_precision
from shapely.geometry import mapping
from shapely.ops import substring, transform, unary_union

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = Path(sys.argv[1])
BASE = "PF224B_AMB-EP-10-01-03-AT-10-SIG-KMZ"
TO_WGS84 = Transformer.from_crs(3763, 4326, always_xy=True)


def read_geometry(blob):
    """GeoPackage binary header (magic, version, flags, srs, envelope) + WKB."""
    assert blob[:2] == b"GP"
    envelope_sizes = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}
    offset = 8 + envelope_sizes[(blob[3] >> 1) & 0b111]
    return force_2d(from_wkb(bytes(blob[offset:])))


features = []


def add_feature(feature_id, label, layer, source, geometries, simplify_m=0.0, extra=None):
    if not geometries:
        raise ValueError(f"No geometries for {feature_id}")
    official = unary_union(geometries)
    assert official.is_valid and not official.is_empty, feature_id
    simplified = official.simplify(simplify_m, preserve_topology=True) if simplify_m else official
    assert simplified.is_valid and not simplified.is_empty, feature_id
    wgs84 = set_precision(transform(TO_WGS84.transform, simplified), 1e-6)
    properties = {
        "label": label,
        "layer": layer,
        "source": source,
        "source_feature_count": len(geometries),
        "simplification_m": simplify_m,
    }
    if official.geom_type in ("LineString", "MultiLineString"):
        properties["length_km_epsg3763"] = round(official.length / 1000, 3)
    if official.geom_type in ("Polygon", "MultiPolygon"):
        properties["area_ha_epsg3763"] = round(official.area / 10000, 2)
    if extra:
        properties.update(extra)
    features.append({
        "type": "Feature",
        "id": feature_id,
        "properties": properties,
        "geometry": mapping(wgs84),
    })
    return official


with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile(ARCHIVE) as archive:
        archive.extractall(tmp)
    folder = Path(tmp) / BASE

    tracados = sqlite3.connect(folder / "02-Tracados.gpkg")
    axes = {}
    for solution, table in (("a", "Lote 1B-Sol A"), ("b", "Lote 1B-Sol B")):
        candidates = [read_geometry(g) for (g,) in tracados.execute(
            f'SELECT geom FROM "{table}" WHERE LAYER = ?', ("TRA-H-GTR_Eixo",))]
        # The longest axis feature is the full alignment; the rest are the
        # Braga branch link, station throats and crossovers.
        main = max(candidates, key=lambda g: g.length)
        axes[solution] = main.geoms[0] if main.geom_type == "MultiLineString" else main
        add_feature(
            f"eixo-{solution}",
            f"Eixo da Solução {solution.upper()}",
            f"eixo{solution.upper()}",
            f"02-Tracados.gpkg / {table} / TRA-H-GTR_Eixo (eixo principal)",
            [axes[solution]],
            simplify_m=2.0,
        )

    # Environmentally most favourable corridor (RNT, chapter 6): Trecho 1
    # Alternative 8 (B1+A2+A3), Trecho 2 A4, Trecho 3 A5, Trecho 4 B6.
    # Chainages from Quadro 2 of the RNT, in metres along each axis.
    segments = [
        ("b", 30, 6700, "B1"),
        ("a", 6708, 16223, "A2+A3"),
        ("a", 16223, 34859, "A4"),
        ("a", 34859, 51579, "A5"),
        ("b", 50824, 65314, "B6"),
    ]
    corridor = [substring(axes[sol], start, end) for sol, start, end, _ in segments]
    add_feature(
        "corredor-favoravel",
        "Corredor globalmente mais favorável (B1+A2+A3+A4+A5+B6)",
        "favoravel",
        "Composição do site a partir dos eixos oficiais, cortados nas "
        "quilometragens do Quadro 2 do RNT",
        corridor,
        simplify_m=2.0,
        extra={"derived": True, "segments": [name for *_, name in segments]},
    )

    for solution, table in (("a", "Sol A Txt OAE"), ("b", "Sol B Txt OAE")):
        stations, structures = [], []
        for name, blob in tracados.execute(
                f'SELECT TEXTSTRING, geom FROM "{table}"'):
            point = read_geometry(blob)
            if name.startswith("Estação"):
                stations.append((name, point))
            elif not name.startswith("Lig"):
                structures.append((name, point))
        for name, point in stations:
            add_feature(
                f"estacao-{solution}-" + name.split()[-1].lower().replace("ç", "c"),
                f"{name} (Solução {solution.upper()})",
                "estacoes",
                f"02-Tracados.gpkg / {table}",
                [point],
                extra={"solution": solution.upper(), "name": name},
            )
        for index, (name, point) in enumerate(structures):
            add_feature(
                f"oae-{solution}-{index}",
                f"{name} (Solução {solution.upper()})",
                f"oae{solution.upper()}",
                f"02-Tracados.gpkg / {table}",
                [point],
                extra={"solution": solution.upper(), "name": name},
            )

    sonoro = sqlite3.connect(folder / "10-Ambiente_Sonoro.gpkg")
    for solution, table in (("a", "Barreiras_SA"), ("b", "Barreiras_SB")):
        barriers = [read_geometry(g) for (g,) in sonoro.execute(
            f'SELECT geom FROM "{table}"')]
        add_feature(
            f"barreiras-{solution}",
            f"Barreiras acústicas previstas (Solução {solution.upper()})",
            f"barreiras{solution.upper()}",
            f"10-Ambiente_Sonoro.gpkg / {table}",
            barriers,
            simplify_m=1.0,
        )

    area = sqlite3.connect(folder / "01-Area_Estudo.gpkg")
    for solution, table in (("a", "L1B_SOL_A_Buffer_400m"),
                            ("b", "L1B_SOL_B_Buffer_400m")):
        buffer = read_geometry(area.execute(
            f'SELECT Shape FROM "{table}"').fetchone()[0])
        add_feature(
            f"buffer-{solution}",
            f"Corredor de estudo de 400 m (Solução {solution.upper()})",
            "buffer",
            f"01-Area_Estudo.gpkg / {table}",
            [buffer],
            simplify_m=20.0,
        )

collection = {"type": "FeatureCollection", "features": features}
geojson_path = ROOT / "assets/data/lav-porto-vigo.geojson"
geojson_path.write_text(json.dumps(collection, ensure_ascii=False, separators=(",", ":")) + "\n")

js_path = ROOT / "assets/js/lav-porto-vigo-geometry.js"
js_path.write_text(
    "/* Geometria oficial do EIA AIA 3964 (Anexo 10 SIG/KMZ), convertida por\n"
    "   scripts/convert-lav-porto-vigo.py. Não editar à mão. */\n"
    "const LAV_PORTO_VIGO_GEOMETRY = "
    + json.dumps(collection, ensure_ascii=False, separators=(",", ":"))
    + ";\n"
)

provenance = {
    "project": "Linha Ferroviária de Alta Velocidade Porto-Valença-Vigo (PF224 - Lote 1B Braga/Valença)",
    "process": "AIA 3964",
    "source_archive": ARCHIVE.name,
    "archive_sha256": hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(),
    "source_crs": "EPSG:3763",
    "output_crs": "EPSG:4326",
    "downloaded_from": "https://participa.pt/pt/consulta/linha-ferroviaria-de-alta-velocidade-porto-valenca-vigo-pf224-lote-1b-braga-valenca",
    "notes": (
        "Eixos principais das Soluções A e B (TRA-H-GTR_Eixo), estações e obras "
        "de arte dos rótulos oficiais, barreiras acústicas do anexo de ambiente "
        "sonoro e buffers de 400 m da área de estudo. O corredor mais favorável "
        "é uma composição do site de troços dos eixos oficiais cortados nas "
        "quilometragens do Quadro 2 do Resumo Não Técnico."
    ),
}
(ROOT / "assets/data/lav-porto-vigo-provenance.json").write_text(
    json.dumps(provenance, ensure_ascii=False, indent=2) + "\n")

for feature in features:
    props = feature["properties"]
    measure = props.get("length_km_epsg3763", props.get("area_ha_epsg3763", ""))
    print(feature["id"], props["layer"], measure)
print(f"{len(features)} features")
