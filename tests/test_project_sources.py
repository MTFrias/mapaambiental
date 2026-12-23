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
        for filename in ['index.html','projetopenedo.html','limitacoes-penedo.html','projeto-boavista.html']:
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
        self.assertEqual(len(cards),13)
        self.assertEqual(Counter(a['data-category'] for a in cards)['hidricos'],2)
        self.assertEqual(sum(a['href']=='projeto-boavista.html' for a in cards),1)
        xml=ElementTree.parse(ROOT/'sitemap.xml')
        self.assertIn('https://mapaambiental.com/projeto-boavista.html',[e.text for e in xml.iter()])

    def test_all_canonical_pages(self):
        stubs={'home.html','projetobigbatt.html','projetocereiro.html','projetoguarda.html'}
        canonical=sorted(p.name for p in ROOT.glob('*.html') if p.name not in stubs)
        self.assertEqual(len(canonical),26)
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

    def test_boavista_has_no_invented_geometry(self):
        page=Page('projeto-boavista.html')
        self.assertFalse(any(a.get('id')=='map' for _,a in page.tags))
        self.assertFalse(any('leaflet' in a.get('src','') for _,a in page.tags))
        text=(ROOT/'projeto-boavista.html').read_text()
        self.assertIn('Consulta pública', (ROOT/'index.html').read_text())
        self.assertIn('Geometria oficial não localizada',text)
        self.assertIn('182 ha',text)

if __name__=='__main__': unittest.main()
