/* Parque Eólico de Cibele (AIA 3971) — geometria oficial do SIG do EIA,
   convertida de EPSG:3763 para EPSG:4326 sem simplificação.
   Ver assets/data/cibele-provenance.json e scripts/convert-cibele.py. */

/* ---------- MAP SETUP ---------- */
const map = L.map('map', {zoomControl: false}).setView([39.262, -8.988], 12);
L.control.zoom({position: 'bottomright'}).addTo(map);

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
    document.getElementById('basemapLabel').textContent = "Ver mapa base";
  } else {
    map.removeLayer(baseSatellite); map.removeLayer(satelliteLabels); map.addLayer(baseStreets);
    document.getElementById('basemapLabel').textContent = "Ver satélite";
  }
}

function setInfo(html) { document.getElementById('infopanel').innerHTML = html; }

const layers = {};
['turbines', 'platforms', 'accessNew', 'accessUpgrade', 'lineAerial', 'lineBuried',
 'internalCables', 'switchPosts', 'substation', 'yard', 'protectionStrip']
  .forEach(name => { layers[name] = L.layerGroup(); });

function toggleLayer(name, visible) {
  if (!layers[name]) return;
  if (visible) layers[name].addTo(map); else map.removeLayer(layers[name]);
}

function featuresOf(layerId) {
  return CIBELE_GEOMETRY.features.filter(f => f.properties.layer === layerId);
}

/* ---------- AEROGERADORES ---------- */
function turbineIcon(color, s) {
  const blade = (angleDeg) => `<path d="M0,0 C -2.1,-3.6 -1.6,-8.4 0,-12 C 1.6,-8.4 2.1,-3.6 0,0 Z" fill="#FFFFFF" stroke="${color}" stroke-width="1" transform="rotate(${angleDeg})"/>`;
  const svg = `
    <svg width="${s}" height="${s}" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
      <line x1="20" y1="16.5" x2="20" y2="37" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="20" y1="16.5" x2="20" y2="37" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
      <g transform="translate(20,15)">
        <g class="turbine-blades" style="transform-origin:0px 0px;">
          ${blade(0)}${blade(120)}${blade(240)}
        </g>
        <circle cx="0" cy="0" r="2.1" fill="${color}" stroke="#fff" stroke-width="0.8"/>
      </g>
    </svg>`;
  return L.divIcon({html: svg, className: 'turbine-icon', iconSize: [s, s],
    iconAnchor: [s / 2, s - 3], popupAnchor: [0, -(s - 6)], tooltipAnchor: [0, -(s - 10)]});
}

function turbinePanelHtml(name, lat, lon) {
  return `
  <span class="kicker">Aerogerador (posição do Estudo Prévio)</span>
  <h3>${name}</h3>
  <div class="panel-block">
    <div class="panel-block-title">Características previstas (EIA, Quadro 4.2)</div>
    <div class="panel-block-body">
      <div class="fact"><span class="k">Potência unitária</span><span class="v">4,5 MW</span></div>
      <div class="fact"><span class="k">Altura do veio ao solo</span><span class="v">113 m</span></div>
      <div class="fact"><span class="k">Diâmetro do rotor</span><span class="v">172 m (Quadro 4.2)</span></div>
      <div class="fact"><span class="k">Altura total aproximada</span><span class="v">≈ 199 m (cálculo do site: 113 + 172/2)</span></div>
      <div class="fact"><span class="k">Potência sonora</span><span class="v">108,4 dB(A) LWA</span></div>
      <div class="fact"><span class="k">Coordenadas (WGS84)</span><span class="v">${lat.toFixed(6)}, ${lon.toFixed(6)}</span></div>
    </div>
  </div>
  <div class="flag">A numeração vai de AG2 a AG15: o AG1 foi eliminado após o parecer à PDA
    (n.º 266) e a numeração original foi mantida (EIA, secção 4.2.1.1). O modelo final do
    aerogerador só será escolhido no Projeto de Execução; a modelação de produção citada no EIA
    usa um Vestas V163 (rotor de 163 m), diferente dos 172 m do Quadro 4.2.</div>
  <div class="lg-note" style="margin-top:8px;">Fonte: EIA, Volume 1 – Relatório Técnico
    (T08125_01_v1, novembro de 2026), Quadros 4.2 e 4.3; posição do SIG oficial do EIA.</div>`;
}

const turbineMarkers = [];
featuresOf('turbines').forEach(feature => {
  const [lon, lat] = feature.geometry.coordinates;
  const name = feature.properties.name;
  const marker = L.marker([lat, lon], {icon: turbineIcon('#2F5233', 34), keyboard: true,
    title: `Aerogerador ${name}`});
  marker.bindTooltip(name, {permanent: true, direction: 'right', offset: [6, 0], className: 'ag-label'});
  marker.bindPopup(`<b>Aerogerador ${name}</b><br>4,5 MW · veio a 113 m<br>Posição do Estudo Prévio (SIG oficial)`, {maxWidth: 260});
  marker.on('click', () => setInfo(turbinePanelHtml(name, lat, lon)));
  marker.addTo(layers.turbines);
  turbineMarkers.push(marker);
});

/* ---------- CAMADAS DE ÁREA E LINHA ---------- */
const areaStyles = {
  platforms: {color: '#A8501F', weight: 1.5, fillColor: '#A8501F', fillOpacity: .25},
  switchPosts: {color: '#5B5B5B', weight: 1.5, fillColor: '#5B5B5B', fillOpacity: .35},
  substation: {color: '#D9A441', weight: 2, fillColor: '#D9A441', fillOpacity: .3},
  yard: {color: '#7B5EA3', weight: 1.5, fillColor: '#7B5EA3', fillOpacity: .25},
  protectionStrip: {color: '#C4432A', weight: 1, fillColor: '#C4432A', fillOpacity: .12}
};

const areaInfo = {
  platforms: ['Plataformas de montagem', '14 plataformas junto aos aerogeradores, para montagem e manutenção. Somam cerca de 10,15 ha no SIG oficial (medição do site sobre a geometria).'],
  switchPosts: ['Postos de corte (30 kV)', 'Dois postos de corte (PC1 e PC2) que recolhem a energia dos aerogeradores antes da ligação à subestação da central solar.'],
  substation: ['Subestação da Central Solar de Cibele', 'Subestação elevadora 30/400 kV da central solar em construção. É aqui que o parque eólico se liga, sem aumentar a potência de injeção licenciada de 100 MVA.'],
  yard: ['Estaleiro', 'Área temporária de estaleiro prevista para a fase de construção (cerca de 0,5 ha no SIG oficial).'],
  protectionStrip: ['Faixa de proteção da linha aérea', 'Faixa de 15 m associada à Alternativa A (linha aérea), com cerca de 4,87 ha no SIG oficial, onde o arvoredo de crescimento rápido é abatido ou decotado. Não existe se for escolhida a Alternativa B (enterrada).']
};

Object.keys(areaStyles).forEach(layerId => {
  featuresOf(layerId).forEach(feature => {
    const shape = L.geoJSON(feature, {style: areaStyles[layerId]});
    const [title, body] = areaInfo[layerId];
    const name = feature.properties.name ? ` ${feature.properties.name}` : '';
    shape.bindPopup(`<b>${title}${name}</b>`, {maxWidth: 260});
    shape.on('click', () => setInfo(`
      <span class="kicker">Elemento do projeto</span>
      <h3>${title}${name}</h3>
      <div class="panel-block"><div class="panel-block-body"><p>${body}</p></div></div>
      <div class="lg-note" style="margin-top:8px;">Geometria do SIG oficial do EIA (AIA 3971), sem simplificação.</div>`));
    shape.addTo(layers[layerId]);
  });
});

const lineStyles = {
  accessNew: {color: '#A8501F', weight: 2.5, opacity: .9},
  accessUpgrade: {color: '#8A6D3B', weight: 2, opacity: .8, dashArray: '5 4'},
  lineAerial: {color: '#C4432A', weight: 3, opacity: .95},
  lineBuried: {color: '#2FA8C4', weight: 3, opacity: .95, dashArray: '8 5'},
  internalCables: {color: '#5B5B5B', weight: 1.5, opacity: .7}
};

const lineInfo = {
  accessNew: ['Acessos novos', 'Caminhos novos a construir: cerca de 5,19 km no SIG oficial, com 5 m de largura previstos.'],
  accessUpgrade: ['Acessos a beneficiar', 'Caminhos rurais/florestais existentes a beneficiar: cerca de 16,84 km no SIG oficial. Somados aos novos, são cerca de 22,02 km (cálculo do site); o texto do EIA indica «16,83 km» como total, valor que corresponde apenas aos acessos a beneficiar.'],
  lineAerial: ['Alternativa A — linha aérea (30 kV)', 'Linha aérea de cerca de 3,24 km entre os postos de corte e a subestação da central solar, com faixa de proteção de 15 m. É uma das duas alternativas em avaliação; não será construída se for escolhida a Alternativa B.'],
  lineBuried: ['Alternativa B — vala de cabos (30 kV)', 'Ligação subterrânea de cerca de 3,33 km entre os postos de corte e a subestação da central solar. O EIA considera-a preferível em exploração, por eliminar os impactes sobre a avifauna e a paisagem e dispensar a faixa de proteção, apesar de impactes de construção superiores, mas temporários.'],
  internalCables: ['Rede interna de cabos (30 kV)', 'Valas de cabos subterrâneos que interligam os aerogeradores aos postos de corte, em regra ao longo dos acessos.']
};

Object.keys(lineStyles).forEach(layerId => {
  featuresOf(layerId).forEach(feature => {
    const line = L.geoJSON(feature, {style: lineStyles[layerId]});
    const [title, body] = lineInfo[layerId];
    line.bindPopup(`<b>${title}</b>`, {maxWidth: 260});
    line.on('click', () => setInfo(`
      <span class="kicker">Elemento do projeto</span>
      <h3>${title}</h3>
      <div class="panel-block"><div class="panel-block-body"><p>${body}</p></div></div>
      <div class="lg-note" style="margin-top:8px;">Geometria do SIG oficial do EIA (AIA 3971), sem simplificação.</div>`));
    line.addTo(layers[layerId]);
  });
});

/* Camadas ligadas por omissão (coincidem com as caixas assinaladas na página). */
['platforms', 'accessNew', 'accessUpgrade', 'lineAerial', 'lineBuried',
 'switchPosts', 'substation', 'turbines'].forEach(name => layers[name].addTo(map));

const allBounds = L.latLngBounds(turbineMarkers.map(m => m.getLatLng()));
featuresOf('substation').forEach(f => {
  L.geoJSON(f).eachLayer(l => allBounds.extend(l.getBounds()));
});
map.fitBounds(allBounds.pad(0.08));
