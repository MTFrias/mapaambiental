/* Linha de Alta Velocidade Porto-Valença-Vigo, Lote 1B Braga/Valença (AIA 3964).
   Geometria oficial do EIA: Anexo 10 (Ficheiros SIG e KMZ), GeoPackages
   01-Area_Estudo, 02-Tracados e 10-Ambiente_Sonoro (EPSG:3763), convertidos
   para EPSG:4326 por scripts/convert-lav-porto-vigo.py. Proveniência:
   assets/data/lav-porto-vigo-provenance.json.
   O corredor globalmente mais favorável é uma composição do site de troços
   dos eixos oficiais, cortados nas quilometragens do Quadro 2 do Resumo Não
   Técnico; não é uma camada oficial única. */
const geometryById = Object.fromEntries(
  LAV_PORTO_VIGO_GEOMETRY.features.map(feature => [feature.id, feature])
);
const stations = LAV_PORTO_VIGO_GEOMETRY.features.filter(f => f.properties.layer === 'estacoes');
const structuresA = LAV_PORTO_VIGO_GEOMETRY.features.filter(f => f.properties.layer === 'oaeA');
const structuresB = LAV_PORTO_VIGO_GEOMETRY.features.filter(f => f.properties.layer === 'oaeB');

/* ---------- MAP SETUP ---------- */
const map = L.map('map', { zoomControl: false, preferCanvas: true }).setView([41.85, -8.55], 10);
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
  favoravel: L.layerGroup(),
  eixoA: L.layerGroup(),
  eixoB: L.layerGroup(),
  estacoes: L.layerGroup(),
  oaeA: L.layerGroup(),
  oaeB: L.layerGroup(),
  barreirasA: L.layerGroup(),
  barreirasB: L.layerGroup(),
  buffer: L.layerGroup()
};
['favoravel', 'eixoA', 'eixoB', 'estacoes'].forEach(name => layers[name].addTo(map));

function toggleLayer(name, visible) {
  if (!layers[name]) return;
  if (visible) layers[name].addTo(map); else map.removeLayer(layers[name]);
}

const SRC_RNT = 'Fonte: Resumo Não Técnico do EIA (PF224B_AMB.EP.10.01.01-RNT-02, novembro de 2026)';
const SRC_GIS = 'Geometria: Anexo 10 do EIA (Ficheiros SIG e KMZ), EPSG:3763, convertido e simplificado pelo Mapa Ambiental.';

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

function addGeo(featureId, layerName, style, popup, panel) {
  const feature = geometryById[featureId];
  if (!feature) return;
  const geo = L.geoJSON(feature, { style });
  geo.bindPopup(popup, { maxWidth: 280 });
  geo.on('click', () => setInfo(panel));
  geo.addTo(layers[layerName]);
  return geo;
}

/* ---------- EIXOS E CORREDOR MAIS FAVORÁVEL ---------- */
addGeo('corredor-favoravel', 'favoravel',
  { color: '#2F5233', weight: 5, opacity: .95, fill: false },
  '<b>Corredor globalmente mais favorável</b><br>B1 + A2 + A3 + A4 + A5 + B6',
  panelHtml('Conclusão do EIA, geometria composta pelo site',
    'Corredor globalmente mais favorável',
    `<div class="fact"><span class="k">Composição</span><span class="v">Trecho 1: Alternativa 8 (B1+A2+A3 e ligação ao Ramal de Braga) · Trecho 2: A4 · Trecho 3: A5 · Trecho 4: B6</span></div>
     <div class="fact"><span class="k">Extensão desenhada</span><span class="v">66,0 km (medição do site sobre os eixos oficiais)</span></div>
     <div class="fact"><span class="k">Habitações afetadas</span><span class="v">105 (soma do site a partir do Quadro 10 do RNT)</span></div>
     <div class="fact"><span class="k">Área a expropriar</span><span class="v">cerca de 293 ha (soma do site a partir do Quadro 3 do RNT)</span></div>`,
    'É o corredor que o EIA recomenda para prosseguir para projeto de execução. A linha verde foi composta pelo site a partir de troços dos dois eixos oficiais; nas junções entre trechos pode haver pequenos desencontros de quilometragem entre soluções. A decisão final cabe à APA e pode impor outra combinação.',
    `${SRC_RNT}, capítulo 6 e Quadros 3 e 10 (pp. 28, 38–39 e 60–64). ${SRC_GIS}`));

addGeo('eixo-a', 'eixoA',
  { color: '#C4432A', weight: 3, opacity: .9, fill: false },
  '<b>Solução A</b><br>Eixo oficial · 66,6 km',
  panelHtml('Alternativa em estudo', 'Solução A (eixo completo)',
    `<div class="fact"><span class="k">Extensão</span><span class="v">66,616 km (RNT); 66,584 km medidos no SIG oficial</span></div>
     <div class="fact"><span class="k">Trechos</span><span class="v">A1 + A2 + A3 + A4 + A5 + A6</span></div>
     <div class="fact"><span class="k">Habitações afetadas</span><span class="v">103 (soma do site a partir do Quadro 10 do RNT)</span></div>
     <div class="fact"><span class="k">Área a expropriar</span><span class="v">cerca de 292 ha (soma do site a partir do Quadro 3 do RNT)</span></div>`,
    'A Solução A afeta a capela de São Gonçalo, em Braga, implicando a sua demolição, e atravessa a povoação de Panóias com demolição de diversas habitações, segundo o RNT.',
    `${SRC_RNT}, secções 4.2 e 4.3 (pp. 11–27). ${SRC_GIS}`));

addGeo('eixo-b', 'eixoB',
  { color: '#2456A6', weight: 3, opacity: .9, fill: false, dashArray: '7 5' },
  '<b>Solução B</b><br>Eixo oficial · 65,3 km',
  panelHtml('Alternativa em estudo', 'Solução B (eixo completo)',
    `<div class="fact"><span class="k">Extensão</span><span class="v">65,314 km (RNT); 65,283 km medidos no SIG oficial</span></div>
     <div class="fact"><span class="k">Trechos</span><span class="v">B1 + B2 + B3 + B4 + B5 + B6</span></div>
     <div class="fact"><span class="k">Habitações afetadas</span><span class="v">134 (soma do site a partir do Quadro 10 do RNT)</span></div>
     <div class="fact"><span class="k">Área a expropriar</span><span class="v">cerca de 320 ha (soma do site a partir do Quadro 3 do RNT)</span></div>`,
    'A Solução B evita a demolição da capela de São Gonçalo e passa mais perto da cidade de Valença, mas no conjunto afeta mais habitações e exige muito mais escavação (7,9 milhões de m³ contra 3,7 milhões na Solução A, Quadro 8 do RNT).',
    `${SRC_RNT}, secções 4.2 a 4.4 (pp. 11–32). ${SRC_GIS}`));

/* ---------- ESTAÇÕES ---------- */
const stationNotes = {
  Braga: 'Nova estação da LAV na periferia de Braga, sensivelmente entre os km 4+440 e 4+860, com layouts diferentes nas Soluções A e B.',
  Lima: 'Estação de Ponte de Lima, com layout comum às Soluções A e B; é o ponto de articulação dos Trechos 2 e 3.',
  Valença: 'Estação de Valença: na Solução A entre os km 61+900 e 62+130, intercetando a área urbana de Real; na Solução B com cais entre os km 59+500 e 59+925, na periferia de Tuído e mais perto da cidade.'
};
stations.forEach(feature => {
  const [lon, lat] = feature.geometry.coordinates;
  const { name, solution } = feature.properties;
  const key = name.includes('Braga') ? 'Braga' : name.includes('Lima') ? 'Lima' : 'Valença';
  const marker = L.circleMarker([lat, lon], {
    radius: 7, color: '#fff', weight: 2,
    fillColor: solution === 'A' ? '#C4432A' : '#2456A6', fillOpacity: 1
  });
  marker.bindPopup(`<b>${name}</b><br>Localização na Solução ${solution}`, { maxWidth: 260 });
  marker.on('click', () => setInfo(panelHtml('Estação nova da LAV',
    `${name} (Solução ${solution})`,
    `<div class="fact"><span class="k">Estações do lote</span><span class="v">Braga, Ponte de Lima e Valença</span></div>`,
    stationNotes[key],
    `${SRC_RNT}, secções 4.2 e 4.3 (pp. 11–27). Ponto do rótulo oficial no SIG; não é o polígono da estação. ${SRC_GIS}`)));
  marker.addTo(layers.estacoes);
});

/* ---------- TÚNEIS E PONTES (rótulos oficiais) ---------- */
function addStructures(features, layerName, color) {
  features.forEach(feature => {
    const [lon, lat] = feature.geometry.coordinates;
    const { name, solution } = feature.properties;
    const isTunnel = /tunel|túnel/i.test(name);
    const marker = L.circleMarker([lat, lon], {
      radius: 4, color: '#fff', weight: 1.2,
      fillColor: isTunnel ? '#5B5B5B' : color, fillOpacity: 1
    });
    marker.bindPopup(`<b>${name}</b><br>Solução ${solution}`, { maxWidth: 240 });
    marker.on('click', () => setInfo(panelHtml(
      isTunnel ? 'Túnel previsto' : 'Ponte ou viaduto previsto',
      `${name} (Solução ${solution})`,
      `<div class="fact"><span class="k">Tipo</span><span class="v">${isTunnel ? 'Túnel' : 'Ponte / viaduto'}</span></div>`,
      'Ponto do rótulo oficial no SIG do EIA: indica a obra de arte, não a sua extensão. As extensões de cada túnel e ponte estão nos Quadros 4 e 5 do Resumo Não Técnico.',
      `${SRC_RNT}, Quadros 4 e 5 (pp. 28–30). ${SRC_GIS}`)));
    marker.addTo(layers[layerName]);
  });
}
addStructures(structuresA, 'oaeA', '#C4432A');
addStructures(structuresB, 'oaeB', '#2456A6');

/* ---------- BARREIRAS ACÚSTICAS ---------- */
addGeo('barreiras-a', 'barreirasA',
  { color: '#7B5EA3', weight: 4, opacity: .9, fill: false },
  '<b>Barreiras acústicas (Solução A)</b><br>35 troços no SIG',
  panelHtml('Medida de minimização de ruído', 'Barreiras acústicas — Solução A',
    `<div class="fact"><span class="k">Troços no SIG oficial</span><span class="v">35, somando 3,4 km (medição do site)</span></div>`,
    'Barreiras previstas no modelo de ruído do EIA para cumprir os limites legais junto a recetores sensíveis. Em estudo prévio, a localização final pode mudar no projeto de execução.',
    `${SRC_RNT}, secção 5.8 (pp. 41–42). ${SRC_GIS}`));
addGeo('barreiras-b', 'barreirasB',
  { color: '#7B5EA3', weight: 4, opacity: .9, fill: false, dashArray: '5 4' },
  '<b>Barreiras acústicas (Solução B)</b><br>29 troços no SIG',
  panelHtml('Medida de minimização de ruído', 'Barreiras acústicas — Solução B',
    `<div class="fact"><span class="k">Troços no SIG oficial</span><span class="v">29, somando 2,8 km (medição do site)</span></div>`,
    'Barreiras previstas no modelo de ruído do EIA. O número de barreiras por alternativa no texto do RNT não coincide diretamente com o número de troços desenhados no SIG, porque uma barreira pode estar dividida em vários troços.',
    `${SRC_RNT}, secção 5.8 (pp. 41–42). ${SRC_GIS}`));

/* ---------- CORREDORES DE ESTUDO ---------- */
['a', 'b'].forEach(solution => {
  addGeo(`buffer-${solution}`, 'buffer',
    { color: '#5B7C99', weight: 1.5, fillColor: '#5B7C99', fillOpacity: .06, dashArray: '6 4' },
    `<b>Corredor de estudo de 400 m</b><br>Solução ${solution.toUpperCase()}`,
    panelHtml('Enquadramento do EIA', `Corredor de estudo (Solução ${solution.toUpperCase()})`,
      `<div class="fact"><span class="k">Área no SIG oficial</span><span class="v">${solution === 'a' ? '2 704' : '2 679'} ha</span></div>`,
      'Faixa de 400 m em redor do traçado usada para caracterizar o território e as condicionantes. Depois da aprovação ambiental, as medidas preventivas abrangerão o corredor de 400 m selecionado, com parecer prévio vinculativo da IP para vários atos e atividades.',
      `${SRC_RNT}, secção 5.14 (pp. 48–51). ${SRC_GIS}`));
});

/* Enquadra o mapa com os dois eixos completos */
map.fitBounds(L.featureGroup([
  L.geoJSON(geometryById['eixo-a']),
  L.geoJSON(geometryById['eixo-b'])
]).getBounds(), { padding: [24, 24] });
