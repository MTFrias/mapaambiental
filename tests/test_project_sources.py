"""Run with unittest; geometry checks require pyproj and shapely."""
import json
import unittest
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
from xml.etree import ElementTree
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self, filename):
        super().__init__(); self.tags=[]; self.feed((ROOT / filename).read_text())
    def handle_starttag(self, tag, attrs): self.tags.append((tag, dict(attrs)))

class ProjectSources(unittest.TestCase):
    def test_geometry(self):
        data=json.loads((ROOT/'assets/data/penedo.geojson').read_text())
        expected={'area': (756,632.2059217560811), 'corridorA': (448,1426.7548124828286), 'corridorB': (506,1475.718296529567), 'line400': (179,15900.526683225102)}
        self.assertEqual({f['id'] for f in data['features']},set(expected))
        back=Transformer.from_crs(4326,3763,always_xy=True)
        for feature in data['features']:
            g=shape(feature['geometry']); count,area=expected[feature['id']]
            self.assertTrue(g.is_valid)
            self.assertEqual(g.geom_type,'Polygon')
            self.assertEqual(sum(len(r) for r in feature['geometry']['coordinates']),count)
            self.assertAlmostEqual(transform(back.transform,g).area/10000,area,places=5)
            x1,y1,x2,y2=g.bounds
            self.assertTrue(-8<x1<x2<-7 and 40<y1<y2<42)
        js=(ROOT/'assets/js/penedo-geometry.js').read_text()
        self.assertEqual(json.loads(js.split('const PENEDO_GEOMETRY = ',1)[1].strip().rstrip(';')),data)

    def test_navigation_and_local_assets(self):
        for filename in ['index.html','projetopenedo.html','limitacoes-penedo.html','projeto-boavista.html','projeto-cibele.html','limitacoes-cibele.html','projeto-lav-porto-vigo.html','limitacoes-lav-porto-vigo.html']:
            page=Page(filename)
            ids=[a['id'] for _,a in page.tags if a.get('id')]
            self.assertEqual(len(ids),len(set(ids)),filename)
            for tag,attrs in page.tags:
                for name in ['href','src']:
                    value=attrs.get(name,''); parsed=urlsplit(value)
                    if value and not parsed.scheme and parsed.path:
                        self.assertTrue((ROOT/unquote(parsed.path)).exists(),(filename,value))
        page=Page('index.html')
        cards=[a for t,a in page.tags if t=='a' and a.get('data-category')]
        self.assertEqual(len(cards),16)
        self.assertEqual(Counter(a['data-category'] for a in cards)['hidricos'],2)
        self.assertEqual(Counter(a['data-category'] for a in cards)['solar'],4)
        self.assertEqual(sum(a['href']=='projeto-sol-evora.html' for a in cards),1)
        self.assertEqual(sum(a['href']=='projeto-boavista.html' for a in cards),1)
        self.assertEqual(sum(a['href']=='projeto-cibele.html' for a in cards),1)
        self.assertEqual(Counter(a['data-category'] for a in cards)['hibrido'],2)
        self.assertEqual(Counter(a['data-category'] for a in cards)['transportes'],1)
        self.assertEqual(sum(a['href']=='projeto-lav-porto-vigo.html' for a in cards),1)
        xml=ElementTree.parse(ROOT/'sitemap.xml')
        self.assertIn('https://mapaambiental.com/projeto-boavista.html',[e.text for e in xml.iter()])

    def test_all_canonical_pages(self):
        stubs={'home.html','projetobigbatt.html','projetocereiro.html','projetoguarda.html'}
        canonical=sorted(p.name for p in ROOT.glob('*.html') if p.name not in stubs)
        self.assertEqual(len(canonical),32)
        for filename in canonical:
            page=Page(filename)
            html_attrs=[a for t,a in page.tags if t=='html']
            self.assertEqual(html_attrs[0].get('lang'),'pt-PT',filename)
            descriptions=[a.get('content','') for t,a in page.tags
                          if t=='meta' and a.get('name')=='description']
            self.assertEqual(len(descriptions),1,filename)
            self.assertTrue(descriptions[0].strip(),filename)
            canonicals=[a.get('href') for t,a in page.tags
                        if t=='link' and a.get('rel')=='canonical']
            expected='https://mapaambiental.com/' if filename=='index.html' \
                else f'https://mapaambiental.com/{filename}'
            self.assertEqual(canonicals,[expected],filename)
            self.assertEqual(sum(t=='h1' for t,_ in page.tags),1,filename)
            ids=[a['id'] for _,a in page.tags if a.get('id')]
            self.assertEqual(len(ids),len(set(ids)),filename)
            for tag,attrs in page.tags:
                if attrs.get('target')=='_blank':
                    self.assertIn('noopener',attrs.get('rel',''),(filename,attrs))
                for name in ['href','src']:
                    value=attrs.get(name,''); parsed=urlsplit(value)
                    if value and not parsed.scheme and parsed.path:
                        self.assertTrue((ROOT/unquote(parsed.path.lstrip('/'))).exists(),
                                        (filename,value))
        for filename in stubs:
            page=Page(filename)
            robots=[a.get('content','') for t,a in page.tags
                    if t=='meta' and a.get('name')=='robots']
            self.assertEqual(robots,['noindex'],filename)
        xml=ElementTree.parse(ROOT/'sitemap.xml')
        ns={'sm':'http://www.sitemaps.org/schemas/sitemap/0.9'}
        locs={e.text for e in xml.getroot().findall('.//sm:loc',ns)}
        expected={'https://mapaambiental.com/'} | {
            f'https://mapaambiental.com/{name}' for name in canonical if name!='index.html'}
        self.assertEqual(locs,expected)

    def test_sol_evora_geometry(self):
        data=json.loads((ROOT/'assets/data/sol-evora.geojson').read_text())
        by_id={f['id']:f for f in data['features']}
        # Official fence polygons total 912.26 ha in EPSG:3763, matching the
        # 912.25 ha in the EIA non-technical summary.
        fence=sum(by_id[i]['properties']['area_ha_epsg3763'] for i in
                  ['vedacao-central','vedacao-norte','vedacao-este','vedacao-bess'])
        self.assertAlmostEqual(fence,912.263,places=2)
        self.assertAlmostEqual(by_id['linha-60kv']['properties']['length_km_epsg3763'],13.619,places=2)
        self.assertAlmostEqual(by_id['linha-400kv']['properties']['length_km_epsg3763'],1.577,places=2)
        self.assertEqual(sum(1 for f in data['features']
                             if f['properties']['layer']=='apoios-60kv'),63)
        self.assertEqual(sum(1 for f in data['features']
                             if f['properties']['layer']=='apoios-400kv'),8)
        for feature in data['features']:
            g=shape(feature['geometry'])
            self.assertTrue(g.is_valid,feature['id'])
            x1,y1,x2,y2=g.bounds
            self.assertTrue(-8<x1<=x2<-7.5 and 38.4<y1<=y2<38.9,feature['id'])
        js=(ROOT/'assets/js/sol-evora-geometry.js').read_text()
        self.assertEqual(json.loads(js.split('const SOL_EVORA_GEOMETRY = ',1)[1].strip().rstrip(';')),data)
        provenance=json.loads((ROOT/'assets/data/sol-evora-provenance.json').read_text())
        self.assertEqual(provenance['source_crs'],'EPSG:3763')
        self.assertEqual(len(provenance['archive_sha256']),64)
        # Individual official panel tables, drawn at close zoom.
        mesas=json.loads((ROOT/'assets/data/sol-evora-mesas.json').read_text())
        self.assertEqual(mesas['count'],25090)
        self.assertEqual(len(mesas['mesas']),25090)
        self.assertEqual(mesas['count_by_nucleus'],
                         {'central':12441,'norte':4331,'este':8318})
        self.assertAlmostEqual(mesas['area_ha_epsg3763'],225.33,places=2)
        self.assertEqual(provenance['panel_tables_count'],25090)
        for row in mesas['mesas']:
            self.assertEqual(len(row),8)
            corners=[(row[0]/1e6,row[1]/1e6)]+[
                ((row[0]+row[i])/1e6,(row[1]+row[i+1])/1e6) for i in (2,4,6)]
            for lon,lat in corners:
                self.assertTrue(-8<lon<-7.5 and 38.4<lat<38.9)
        page_js=(ROOT/'assets/js/sol-evora.js').read_text()
        self.assertIn('assets/data/sol-evora-mesas.json',page_js)
        self.assertIn("toggleLayer('mesas'",(ROOT/'projeto-sol-evora.html').read_text())

    def test_boavista_has_no_invented_geometry(self):
        page=Page('projeto-boavista.html')
        self.assertFalse(any(a.get('id')=='map' for _,a in page.tags))
        self.assertFalse(any('leaflet' in a.get('src','') for _,a in page.tags))
        text=(ROOT/'projeto-boavista.html').read_text()
        self.assertIn('Consulta pública', (ROOT/'index.html').read_text())
        self.assertIn('Geometria oficial não localizada',text)
        self.assertIn('182 ha',text)

    def test_cibele_geometry(self):
        data=json.loads((ROOT/'assets/data/cibele.geojson').read_text())
        by_layer={}
        for f in data['features']:
            by_layer.setdefault(f['properties']['layer'],[]).append(f)
        self.assertEqual({k:len(v) for k,v in by_layer.items()},
            {'turbines':14,'platforms':14,'accessNew':40,'accessUpgrade':32,
             'lineAerial':2,'lineBuried':2,'internalCables':14,'switchPosts':2,
             'substation':1,'yard':1,'protectionStrip':1})
        names=sorted((f['properties']['name'] for f in by_layer['turbines']),key=lambda n:int(n[2:]))
        self.assertEqual(names,[f'AG{i}' for i in range(2,16)])
        back=Transformer.from_crs(4326,3763,always_xy=True)
        for f in data['features']:
            g=shape(f['geometry'])
            self.assertTrue(g.is_valid)
            x1,y1,x2,y2=g.bounds
            self.assertTrue(-9.1<x1<=x2<-8.8 and 39.1<y1<=y2<39.4)
            if 'length_km_epsg3763' in f['properties']:
                self.assertAlmostEqual(transform(back.transform,g).length/1000,
                    f['properties']['length_km_epsg3763'],places=4)
            if 'area_ha_epsg3763' in f['properties']:
                self.assertAlmostEqual(transform(back.transform,g).area/10000,
                    f['properties']['area_ha_epsg3763'],places=4)
        self.assertAlmostEqual(sum(f['properties']['length_km_epsg3763']
            for f in by_layer['lineAerial']),3.241,places=3)
        self.assertAlmostEqual(sum(f['properties']['length_km_epsg3763']
            for f in by_layer['lineBuried']),3.329,places=3)
        js=(ROOT/'assets/js/cibele-geometry.js').read_text()
        self.assertEqual(json.loads(js.split('const CIBELE_GEOMETRY = ',1)[1].strip().rstrip(';')),data)

    def test_lav_porto_vigo_geometry(self):
        data=json.loads((ROOT/'assets/data/lav-porto-vigo.geojson').read_text())
        by_id={f['id']:f for f in data['features']}
        # Official axes measured in EPSG:3763 vs RNT chainages 66.616/65.314 km.
        self.assertAlmostEqual(by_id['eixo-a']['properties']['length_km_epsg3763'],66.584,places=3)
        self.assertAlmostEqual(by_id['eixo-b']['properties']['length_km_epsg3763'],65.283,places=3)
        self.assertAlmostEqual(by_id['corredor-favoravel']['properties']['length_km_epsg3763'],66.0,places=1)
        self.assertTrue(by_id['corredor-favoravel']['properties']['derived'])
        layers=Counter(f['properties']['layer'] for f in data['features'])
        self.assertEqual(layers['estacoes'],6)
        self.assertEqual(layers['oaeA'],25)
        self.assertEqual(layers['oaeB'],26)
        for feature in data['features']:
            g=shape(feature['geometry'])
            self.assertTrue(g.is_valid,feature['id'])
            x1,y1,x2,y2=g.bounds
            self.assertTrue(-8.9<x1<=x2<-8.2 and 41.4<y1<=y2<42.1,feature['id'])
        js=(ROOT/'assets/js/lav-porto-vigo-geometry.js').read_text()
        self.assertEqual(json.loads(js.split('const LAV_PORTO_VIGO_GEOMETRY = ',1)[1].strip().rstrip(';')),data)
        provenance=json.loads((ROOT/'assets/data/lav-porto-vigo-provenance.json').read_text())
        self.assertEqual(provenance['source_crs'],'EPSG:3763')
        self.assertEqual(len(provenance['archive_sha256']),64)

if __name__=='__main__': unittest.main()
