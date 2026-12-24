/* Central Fotovoltaica Sol de Évora (AIA 3924).
   Geometria oficial do EIA: Volume 3, Anexo C (GeoPackage
   D02_W24038_ImplantacaoProjeto.gpkg, EPSG:3763), convertida para
   EPSG:4326 por scripts/convert-sol-evora.py. Proveniência e
   simplificação: assets/data/sol-evora-provenance.json.
   Os blocos de módulos são geometria derivada: união das 25 090 mesas
   oficiais com fecho morfológico de 5 m, pelo que incluem o espaçamento
   entre filas; a área das mesas em si é 225,33 ha (medição do site sobre
   o GeoPackage oficial). Ao aproximar (zoom >= 15), o mapa carrega
   assets/data/sol-evora-mesas.json e desenha as mesas individuais
   oficiais, sem simplificação, apenas as da área visível. */
const geometryById = Object.fromEntries(
  SOL_EVORA_GEOMETRY.features.map(feature => [feature.id, feature])
);
const apoios60 = SOL_EVORA_GEOMETRY.features.filter(f => f.properties.layer === 'apoios-60kv');
const apoios400 = SOL_EVORA_GEOMETRY.features.filter(f => f.properties.layer === 'apoios-400kv');

/* ---------- MAP SETUP ---------- */
const map = L.map('map', { zoomControl: false, preferCanvas: true }).setView([38.647, -7.831], 12);
L.control.zoom({ position: 'bottomright' }).addTo(map);

const baseSatellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
  maxZoom: 19
}).addTo(map);

const satelliteLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
  maxZoom: 19, pane: 'shadowPane'
}).addTo(map);

const baseStreets = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; OpenStreetMap, &copy; CARTO',
  maxZoom: 19
});

let onSatellite = true;
function toggleBasemap() {
  onSatellite = !onSatellite;
  if (onSatellite) {
    map.removeLayer(baseStreets); map.addLayer(baseSatellite); map.addLayer(satelliteLabels);
    document.getElementById('basemapLabel').textContent = 'Ver mapa base';
  } else {
    map.removeLayer(baseSatellite); map.removeLayer(satelliteLabels); map.addLayer(baseStreets);
    document.getElementById('basemapLabel').textContent = 'Ver satélite';
  }
}

function setInfo(html) { document.getElementById('infopanel').innerHTML = html; }

const layers = {
  vedacao: L.layerGroup(),
  modulos: L.layerGroup(),
  mesas: L.layerGroup(),
  desmatacao: L.layerGroup(),
  bess: L.layerGroup(),
  subestacoes: L.layerGroup(),
  linha60: L.layerGroup(),
  linha400: L.layerGroup(),
  cortina: L.layerGroup(),
  estaleiros: L.layerGroup(),
  areaEstudo: L.layerGroup()
};
['vedacao', 'modulos', 'bess', 'subestacoes', 'linha60', 'linha400', 'cortina']
  .forEach(name => layers[name].addTo(map));

function toggleLayer(name, visible) {
  if (!layers[name]) return;
  if (name === 'mesas') { mesasEnabled = visible; updateMesas(); return; }
  if (visible) layers[name].addTo(map); else map.removeLayer(layers[name]);
  if (name === 'modulos') updateMesas();
}

const SRC_RNT = 'Fonte: Resumo Não Técnico do EIA da CSF Sol de Évora (W24.038, Volume 2, 11/11/2026)';
const SRC_GIS = 'Geometria: GeoPackage oficial do EIA (Volume 3, Anexo C), EPSG:3763, convertido e simplificado pelo Mapa Ambiental.';

function panelHtml(kicker, title, factsHtml, flagHtml, sourceNote) {
  return `
    <span class="kicker">${kicker}</span>
    <h3>${title}</h3>
    <div class="panel-block">
      <div class="panel-block-title">Características</div>
      <div class="panel-block-body">${factsHtml}</div>
    </div>
    ${flagHtml ? `<div class="flag">${flagHtml}</div>` : ''}
    <div class="lg-note" style="margin-top:8px;">${sourceNote}</div>
  `;
}

function addPolygon(featureId, layerName, style, popup, panel) {
  const feature = geometryById[featureId];
  if (!feature) return;
  const polygon = L.geoJSON(feature, { style });
  polygon.bindPopup(popup, { maxWidth: 280 });
  polygon.on('click', () => setInfo(panel));
  polygon.addTo(layers[layerName]);
  return polygon;
}

/* ---------- VEDAÇÃO E NÚCLEOS ---------- */
const nuclei = [
  { slug: 'central', name: 'Núcleo Central', area: '453,8 ha', power: '238,62 MWp',
    note: 'Maior núcleo; acolhe a Subestação Elevadora Sol de Évora. A vedação desenhada (453,84 ha no SIG) exclui a vedação do BESS, mostrada em separado.' },
  { slug: 'norte', name: 'Núcleo Norte', area: '160,7 ha', power: '83,07 MWp',
    note: 'Ligado ao Núcleo Central por linha subterrânea de média tensão (30 kV, cerca de 3,2 km), não desenhada neste mapa.' },
  { slug: 'este', name: 'Núcleo Este', area: '295,01 ha', power: '159,54 MWp',
    note: 'Núcleo mais distante, a sudeste; acolhe a Subestação da Morgada e insere-se na IBA Planície de Évora, segundo o EIA.' }
];
const envelopePolygons = [];
nuclei.forEach(nucleus => {
  addPolygon(`vedacao-${nucleus.slug}`, 'vedacao',
    { color: '#D9A441', weight: 2, fillColor: '#D9A441', fillOpacity: .10 },
    `<b>Vedação — ${nucleus.name}</b><br>${nucleus.area} · ${nucleus.power}`,
    panelHtml('Central solar fotovoltaica', `Vedação — ${nucleus.name}`,
      `<div class="fact"><span class="k">Área do núcleo (RNT)</span><span class="v">${nucleus.area}</span></div>
       <div class="fact"><span class="k">Potência estimada</span><span class="v">${nucleus.power}</span></div>
       <div class="fact"><span class="k">Central completa</span><span class="v">912,25 ha · 481,226 MWp · 702 520 módulos</span></div>`,
      nucleus.note,
      `${SRC_RNT}, secção 3.2.1 (p. 11). ${SRC_GIS}`));
  envelopePolygons.push(addPolygon(`modulos-${nucleus.slug}`, 'modulos',
    { color: '#33566e', weight: 1, fillColor: '#33566e', fillOpacity: .38 },
    `<b>Blocos de módulos — ${nucleus.name}</b><br>Envelope derivado das mesas oficiais`,
    panelHtml('Geometria derivada pelo site', `Blocos de módulos — ${nucleus.name}`,
      `<div class="fact"><span class="k">Potência do núcleo</span><span class="v">${nucleus.power}</span></div>
       <div class="fact"><span class="k">Módulos (central completa)</span><span class="v">702 520, de 685 Wp</span></div>
       <div class="fact"><span class="k">Área das mesas (medição do site)</span><span class="v">225,33 ha no conjunto dos três núcleos</span></div>`,
      'Com o mapa afastado, os blocos são o envelope das 25 090 mesas oficiais unidas com fecho de 5 m: incluem o espaçamento entre filas. Ao aproximar, o mapa desenha as mesas individuais oficiais (camada «Mesas dos painéis»).',
      `${SRC_RNT}, secções 3.1 e 3.2.1 (pp. 7 e 11). ${SRC_GIS}`)));
});

/* ---------- ÁREA DE DESMATAÇÃO E ÁREA DE ESTUDO ---------- */
addPolygon('area-desmatacao', 'desmatacao',
  { color: '#A8501F', weight: 1.5, fillColor: '#A8501F', fillOpacity: .14, dashArray: '5 4' },
  '<b>Área de desmatação dos módulos</b><br>726,0 ha no SIG oficial',
  panelHtml('Camada oficial do EIA', 'Área de desmatação dos módulos',
    `<div class="fact"><span class="k">Área no SIG oficial</span><span class="v">726,0 ha (59 polígonos)</span></div>
     <div class="fact"><span class="k">Área da vedação total</span><span class="v">912,25 ha</span></div>`,
    'Camada «AreaDesmatar» do GeoPackage oficial, simplificada a 10 m para visualização (área desenhada: 711,5 ha). É a área de desmatação associada à implantação dos módulos, não a área de painéis.',
    SRC_GIS));

addPolygon('area-estudo-500m', 'areaEstudo',
  { color: '#5B7C99', weight: 2, fillColor: '#5B7C99', fillOpacity: .05, dashArray: '6 4' },
  '<b>Área de estudo do EIA</b><br>Buffer de 500 m em redor da implantação',
  panelHtml('Enquadramento do EIA', 'Área de estudo (buffer de 500 m)',
    `<div class="fact"><span class="k">Área</span><span class="v">4 799,2 ha no SIG oficial</span></div>`,
    'O EIA caracteriza uma área de estudo correspondente a um buffer de 500 m em relação ao limite da área de implantação.',
    `${SRC_RNT}, capítulo 2 (p. 3). ${SRC_GIS}`));

/* ---------- BESS ---------- */
addPolygon('vedacao-bess', 'bess',
  { color: '#7B5EA3', weight: 2, fillColor: '#7B5EA3', fillOpacity: .12 },
  '<b>Núcleo BESS</b><br>2,65 ha · 200 MW / 802,4 MWh',
  panelHtml('Armazenamento de energia', 'Núcleo BESS (baterias)',
    `<div class="fact"><span class="k">Área da plataforma</span><span class="v">2,65 ha</span></div>
     <div class="fact"><span class="k">Potência nominal</span><span class="v">200 MW</span></div>
     <div class="fact"><span class="k">Capacidade útil</span><span class="v">802,4 MWh (autonomia de 4 h)</span></div>
     <div class="fact"><span class="k">Contentores</span><span class="v">160, de lítio-ferro-fosfato (LFP)</span></div>`,
    'Descrito no EIA como um dos maiores sistemas de armazenamento previstos em Portugal. Inclui bacias de retenção/infiltração e reservatório de água de 954 m³ para combate a incêndios.',
    `${SRC_RNT}, secções 3.1 e 3.2.4 (pp. 8 e 13–14). ${SRC_GIS}`));
addPolygon('bess-contentores', 'bess',
  { color: '#7B5EA3', weight: 1, fillColor: '#7B5EA3', fillOpacity: .55 },
  '<b>Contentores de baterias</b><br>160 contentores de 5 015 kWh',
  panelHtml('Armazenamento de energia', 'Contentores de baterias',
    `<div class="fact"><span class="k">Número</span><span class="v">160 contentores</span></div>
     <div class="fact"><span class="k">Capacidade unitária</span><span class="v">5 015 kWh</span></div>
     <div class="fact"><span class="k">Capacidade total</span><span class="v">802,4 MWh</span></div>`,
    'A Tabela 3.1 do RNT escreve «5 015 MWh» por contentor; o texto da secção 3.2.4 e a aritmética (160 × 5 015 kWh) confirmam que a unidade correta é kWh.',
    `${SRC_RNT}, Tabela 3.1 (p. 10) e secção 3.2.4 (p. 14). ${SRC_GIS}`));

/* ---------- SUBESTAÇÕES ---------- */
addPolygon('subestacao-sol-evora', 'subestacoes',
  { color: '#A33B3B', weight: 2.5, fillColor: '#A33B3B', fillOpacity: .35 },
  '<b>Subestação Elevadora Sol de Évora</b><br>30/60/400 kV',
  panelHtml('Infraestrutura elétrica', 'Subestação Elevadora Sol de Évora',
    `<div class="fact"><span class="k">Níveis de tensão</span><span class="v">30/60/400 kV</span></div>
     <div class="fact"><span class="k">Transformadores</span><span class="v">3 × 30/400 kV (120/140 MVA) e 1 × 60/400 kV (102/136/170 MVA)</span></div>
     <div class="fact"><span class="k">Área no SIG</span><span class="v">1,97 ha</span></div>
     <div class="fact"><span class="k">Freguesia</span><span class="v">Nossa Senhora da Graça do Divor, Évora</span></div>`,
    'Escoa a energia da central para a rede pública de 400 kV através da linha para a Subestação do Divor (REN).',
    `${SRC_RNT}, secções 3.1 e 3.2.3 (pp. 7 e 12–13). ${SRC_GIS}`));
addPolygon('subestacao-morgada', 'subestacoes',
  { color: '#A33B3B', weight: 2.5, fillColor: '#A33B3B', fillOpacity: .35 },
  '<b>Subestação Elevadora da Morgada</b><br>30/60 kV',
  panelHtml('Infraestrutura elétrica', 'Subestação Elevadora da Morgada',
    `<div class="fact"><span class="k">Níveis de tensão</span><span class="v">30/60 kV</span></div>
     <div class="fact"><span class="k">Potência nominal</span><span class="v">64/85 MVA (2 transformadores)</span></div>
     <div class="fact"><span class="k">Plataforma</span><span class="v">cerca de 3 650 m²</span></div>
     <div class="fact"><span class="k">Freguesia</span><span class="v">São Miguel de Machede, Évora</span></div>`,
    'Recolhe a energia do Núcleo Este e envia-a, pela linha de 60 kV, para a Subestação Sol de Évora.',
    `${SRC_RNT}, secções 3.1 e 3.2.2 (pp. 7–8 e 11–12). ${SRC_GIS}`));
addPolygon('subestacao-divor', 'subestacoes',
  { color: '#5B5B5B', weight: 2, fillColor: '#5B5B5B', fillOpacity: .3 },
  '<b>Subestação do Divor (REN)</b><br>Existente · ponto de ligação de 400 MVA',
  panelHtml('Infraestrutura existente', 'Subestação do Divor (REN)',
    `<div class="fact"><span class="k">Situação</span><span class="v">Subestação existente da Rede Nacional de Transporte</span></div>
     <div class="fact"><span class="k">Capacidade reservada</span><span class="v">400 MVA para a Sol de Évora (acordo com a REN, setembro de 2023)</span></div>
     <div class="fact"><span class="k">Injeção prevista</span><span class="v">2029/2030</span></div>`,
    'É também o ponto de ligação previsto para outras centrais da envolvente, incluindo a Graça do Divor e a Divor, o que concentra infraestruturas nesta zona.',
    `${SRC_RNT}, secções 3 e 3.1 (pp. 4 e 7). ${SRC_GIS}`));

/* ---------- LINHAS ELÉTRICAS E APOIOS ---------- */
function addLine(featureId, layerName, color, popup, panel) {
  const feature = geometryById[featureId];
  if (!feature) return;
  const line = L.geoJSON(feature, { style: { color, weight: 3, fill: false } });
  line.bindPopup(popup, { maxWidth: 280 });
  line.on('click', () => setInfo(panel));
  line.addTo(layers[layerName]);
}

addLine('linha-60kv', 'linha60', '#C4432A',
  '<b>Linha elétrica de 60 kV</b><br>Morgada → Sol de Évora · 13,7 km',
  panelHtml('Ligação elétrica', 'Linha de alta tensão de 60 kV',
    `<div class="fact"><span class="k">Extensão total</span><span class="v">13 707 m (13 620 m aéreos e 87 m subterrâneos)</span></div>
     <div class="fact"><span class="k">Apoios</span><span class="v">63</span></div>
     <div class="fact"><span class="k">Faixa de proteção</span><span class="v">25 m de largura máxima</span></div>`,
    'Circuito duplo aéreo entre a Subestação da Morgada e a Subestação Sol de Évora. O EIA prevê sinalização para avifauna nos vãos dentro da IBA Planície de Évora (apoios 1 a 35) e dispositivos anti-poiso.',
    `${SRC_RNT}, secções 3.1, 3.2.5 e medidas (pp. 8, 15 e 59). ${SRC_GIS}`));

addLine('linha-400kv', 'linha400', '#7A1F1F',
  '<b>Linha elétrica de 400 kV</b><br>Sol de Évora → Divor (REN) · 1,57 km',
  panelHtml('Ligação elétrica', 'Linha de muito alta tensão de 400 kV',
    `<div class="fact"><span class="k">Extensão</span><span class="v">1 574,75 m (Tabela 3.1); cerca de 1,5 km no texto</span></div>
     <div class="fact"><span class="k">Apoios</span><span class="v">6, dos quais 4 partilhados com a futura linha da Graça do Divor</span></div>
     <div class="fact"><span class="k">Faixa de proteção</span><span class="v">45 m de largura máxima</span></div>`,
    'Ligação à Subestação do Divor da REN. A partilha de apoios com a Graça do Divor concentra os dois corredores, mas também os impactes cumulativos na envolvente da subestação.',
    `${SRC_RNT}, secções 3.1 e 3.2.5 (pp. 8 e 15). ${SRC_GIS}`));

function addTowers(features, layerName, color, title, sourceNote) {
  features.forEach(feature => {
    const [lon, lat] = feature.geometry.coordinates;
    const marker = L.circleMarker([lat, lon], {
      radius: 4, color: '#fff', weight: 1.2, fillColor: color, fillOpacity: 1
    });
    const height = feature.properties.height_m;
    marker.bindPopup(`<b>${feature.properties.label}</b>${height ? `<br>Altura: ${height} m` : ''}`,
      { maxWidth: 240 });
    marker.on('click', () => setInfo(panelHtml('Ligação elétrica', feature.properties.label,
      `<div class="fact"><span class="k">Altura</span><span class="v">${height ? `${height} m` : 'não indicada no SIG'}</span></div>
       ${feature.properties.municipality ? `<div class="fact"><span class="k">Concelho</span><span class="v">${feature.properties.municipality}</span></div>` : ''}`,
      title, sourceNote)));
    marker.addTo(layers[layerName]);
  });
}
addTowers(apoios60, 'linha60', '#C4432A',
  'Apoio da linha aérea de 60 kV entre a Morgada e a Sol de Évora.',
  `${SRC_RNT}, secção 3.2.5 (p. 15). ${SRC_GIS}`);
addTowers(apoios400, 'linha400', '#7A1F1F',
  'Apoio ou pórtico da linha de 400 kV para a Subestação do Divor; 4 dos 6 apoios serão partilhados com a futura linha da Graça do Divor.',
  `${SRC_RNT}, secção 3.2.5 (p. 15). ${SRC_GIS}`);

/* ---------- CORTINA ARBÓREA E ESTALEIROS ---------- */
addPolygon('cortina-arborea', 'cortina',
  { color: '#6B8E4E', weight: 1.5, fillColor: '#6B8E4E', fillOpacity: .4 },
  '<b>Cortina arbórea</b><br>Cerca de 34 ha previstos',
  panelHtml('Integração paisagística', 'Cortina arbórea',
    `<div class="fact"><span class="k">Área no SIG oficial</span><span class="v">34,24 ha (49 polígonos)</span></div>
     <div class="fact"><span class="k">Previsão do EIA</span><span class="v">cerca de 34 ha de cortinas arbóreo-arbustivas</span></div>`,
    'Medida de integração paisagística. Segundo o estudo de visibilidade do EIA, em Courelas das Mascarenhas a área de painéis visível passaria de cerca de 9,2 ha para 1,1 ha com a cortina.',
    `${SRC_RNT}, impactes na paisagem e conclusões (pp. 51 e 65). ${SRC_GIS}`));

addPolygon('estaleiros', 'estaleiros',
  { color: '#8A6D3B', weight: 2, fillColor: '#8A6D3B', fillOpacity: .3, dashArray: '4 3' },
  '<b>Estaleiros de obra</b><br>4 áreas temporárias · 4,77 ha',
  panelHtml('Fase de construção', 'Estaleiros (temporários)',
    `<div class="fact"><span class="k">Número e área</span><span class="v">4 estaleiros, 4,77 ha no total</span></div>
     <div class="fact"><span class="k">Duração da obra</span><span class="v">cerca de 24 meses; até 600 trabalhadores em simultâneo (estimativa majorada de 720)</span></div>`,
    'Ocupação temporária durante a construção, com recuperação das áreas após a desmobilização, segundo o EIA.',
    `${SRC_RNT}, secções 3.3.1 e mão de obra (pp. 16 e 26–27). ${SRC_GIS}`));

/* ---------- MESAS INDIVIDUAIS (GEOMETRIA OFICIAL, AO APROXIMAR) ---------- */
const MESAS_MIN_ZOOM = 15;
let mesasEnabled = true;
let mesasData = null;      // decoded rows with bbox, after lazy load
let mesasLoading = false;
let mesasLayer = null;

function decodeMesas(payload) {
  return payload.mesas.map(row => {
    const corners = [[row[1] / 1e6, row[0] / 1e6]];
    for (let i = 2; i < 8; i += 2) {
      corners.push([(row[1] + row[i + 1]) / 1e6, (row[0] + row[i]) / 1e6]);
    }
    const lats = corners.map(c => c[0]), lons = corners.map(c => c[1]);
    return { corners, south: Math.min(...lats), north: Math.max(...lats),
             west: Math.min(...lons), east: Math.max(...lons) };
  });
}

function loadMesas() {
  if (mesasData || mesasLoading) return;
  mesasLoading = true;
  const embedded = window.SOL_EVORA_MESAS_DATA;
  const request = embedded ? Promise.resolve(embedded)
    : fetch('assets/data/sol-evora-mesas.json').then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
  request.then(payload => {
    mesasData = decodeMesas(payload);
    mesasLoading = false;
    updateMesas();
  }).catch(() => {
    mesasLoading = false;
    setInfo(panelHtml('Geometria oficial do EIA', 'Mesas dos painéis',
      '<div class="fact"><span class="k">Mesas no projeto</span><span class="v">25 090</span></div>',
      'Não foi possível carregar o ficheiro das mesas individuais; o mapa continua a mostrar os blocos de módulos (envelope derivado).',
      SRC_GIS));
  });
}

function setEnvelopeFaded(faded) {
  envelopePolygons.forEach(polygon => {
    if (polygon) polygon.setStyle({ fillOpacity: faded ? .07 : .45, opacity: faded ? .35 : 1 });
  });
}

function updateMesas() {
  const show = mesasEnabled && map.getZoom() >= MESAS_MIN_ZOOM;
  if (!show) {
    if (map.hasLayer(layers.mesas)) map.removeLayer(layers.mesas);
    setEnvelopeFaded(false);
    return;
  }
  if (!mesasData) { loadMesas(); return; }
  const bounds = map.getBounds().pad(0.15);
  const rings = mesasData
    .filter(m => m.north >= bounds.getSouth() && m.south <= bounds.getNorth()
              && m.east >= bounds.getWest() && m.west <= bounds.getEast())
    .map(m => m.corners);
  layers.mesas.clearLayers();
  mesasLayer = L.polygon(rings, {
    color: '#0f2436', weight: .6, fillColor: '#1d3a52', fillOpacity: .92
  });
  /* Grelha de células ilustrativa sobre as mesas oficiais, só muito perto */
  if (map.getZoom() >= 17) {
    const cellSegs = [];
    mesasData.filter(m => m.north >= bounds.getSouth() && m.south <= bounds.getNorth()
              && m.east >= bounds.getWest() && m.west <= bounds.getEast())
      .slice(0, 2500).forEach(m => {
        const c = m.corners;
        const d01 = Math.hypot(c[1][0]-c[0][0], c[1][1]-c[0][1]);
        const d12 = Math.hypot(c[2][0]-c[1][0], c[2][1]-c[1][1]);
        const [a, b2, d] = d01 >= d12 ? [c[0], c[1], c[3]] : [c[1], c[2], c[0]];
        for (let i = 1; i < 14; i++) {
          const t = i / 14;
          cellSegs.push([[a[0]+(b2[0]-a[0])*t, a[1]+(b2[1]-a[1])*t],
                         [d[0]+((d[0]+b2[0]-a[0])-d[0])*t, d[1]+((d[1]+b2[1]-a[1])-d[1])*t]]);
        }
      });
    if (cellSegs.length) L.polyline(cellSegs,
      { color: '#7fa3bd', weight: .6, opacity: .7 }).addTo(layers.mesas);
  }
  mesasLayer.bindPopup(
    '<b>Mesas dos painéis</b><br>Geometria oficial do EIA, mesa a mesa',
    { maxWidth: 260 });
  mesasLayer.on('click', () => setInfo(panelHtml('Geometria oficial do EIA',
    'Mesas dos painéis (25 090)',
    `<div class="fact"><span class="k">Mesas desenhadas</span><span class="v">25 090 nos três núcleos (12 441 + 4 331 + 8 318)</span></div>
     <div class="fact"><span class="k">Dimensão de cada mesa</span><span class="v">2,38 × 37,66 m no SIG oficial</span></div>
     <div class="fact"><span class="k">Área total das mesas</span><span class="v">225,33 ha (medição do site sobre o GeoPackage)</span></div>
     <div class="fact"><span class="k">Módulos</span><span class="v">702 520, de 685 Wp</span></div>`,
    'Cada retângulo azul-escuro é uma mesa oficial do GeoPackage do EIA, sem simplificação, desenhada com o aspeto de um painel fotovoltaico; a grelha fina de células ao aproximar muito é apenas ilustrativa. Com o mapa afastado, a mesma área aparece como blocos (envelope derivado, que inclui o espaçamento entre filas).',
    `${SRC_RNT}, secções 3.1 e 3.2.1 (pp. 7 e 11). ${SRC_GIS}`)));
  mesasLayer.addTo(layers.mesas);
  if (!map.hasLayer(layers.mesas)) layers.mesas.addTo(map);
  setEnvelopeFaded(map.hasLayer(layers.modulos));
}

map.on('zoomend moveend', updateMesas);

/* Enquadra o mapa com os três núcleos e as linhas */
const boundsFeatures = ['vedacao-central', 'vedacao-norte', 'vedacao-este', 'subestacao-divor']
  .map(id => L.geoJSON(geometryById[id]));
map.fitBounds(L.featureGroup(boundsFeatures).getBounds(), { padding: [24, 24] });
