/* Official complete geometry converted from EPSG:3763 to EPSG:4326.
   See assets/data/penedo-provenance.json and scripts/convert-penedo.py. */
const geometryByLayer = Object.fromEntries(PENEDO_GEOMETRY.features.map(feature => [feature.id, feature]));

/* ---------- MAP SETUP ---------- */
const map = L.map('map', {zoomControl:false}).setView([40.98,-7.55], 10);
L.control.zoom({position:'bottomright'}).addTo(map);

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
function toggleBasemap(){
  onSatellite = !onSatellite;
  if(onSatellite){
    map.removeLayer(baseStreets); map.addLayer(baseSatellite); map.addLayer(satelliteLabels);
    document.getElementById('basemapLabel').textContent = "Ver mapa base";
  } else {
    map.removeLayer(baseSatellite); map.removeLayer(satelliteLabels); map.addLayer(baseStreets);
    document.getElementById('basemapLabel').textContent = "Ver satélite";
  }
}

function setInfo(html){ document.getElementById('infopanel').innerHTML = html; }

const layers = { area: L.layerGroup(), corridorA: L.layerGroup(), corridorB: L.layerGroup(), line400: L.layerGroup() };
layers.line400.addTo(map);
layers.corridorB.addTo(map);
layers.corridorA.addTo(map);
layers.area.addTo(map);

function toggleLayer(name, visible){
  if(!layers[name]) return;
  if(visible) layers[name].addTo(map); else map.removeLayer(layers[name]);
}

/* ---------- ÁREA DE ESTUDO DA CENTRAL SOLAR ---------- */
const areaPolygon = L.geoJSON(geometryByLayer.area, {style: {
  color:"#D9A441", weight:2.5, fillColor:"#D9A441", fillOpacity:.18
}});

const areaPanelHtml = `
  <span class="kicker">Área de estudo</span>
  <h3>Central Solar Fotovoltaica de Penedo</h3>
  <div class="panel-block">
    <div class="panel-block-title">Enquadramento</div>
    <div class="panel-block-body">
      <div class="fact"><span class="k">Área de estudo</span><span class="v">≈ 723 ha (PDA); ≈ 632,21 ha (SIG)</span></div>
      <div class="fact"><span class="k">Área de painéis e inversores</span><span class="v">≈ 64 ha</span></div>
      <div class="fact"><span class="k">Localização</span><span class="v">Trancoso (Guilheiro) e Penedono (Beselga,
            Antas e Ourozinho)</span></div>
      <div class="fact"><span class="k">Potência instalada</span><span class="v">142 MWp</span></div>
      <div class="fact"><span class="k">Produção média anual</span><span class="v">≈ 279 GWh/ano</span></div>
      <div class="fact"><span class="k">Módulos fotovoltaicos</span><span class="v">234 711 (605 Wp cada)</span></div>
      <div class="fact"><span class="k">Inversores</span><span class="v">429 (330 000 VA cada)</span></div>
      <div class="fact"><span class="k">Postos de transformação</span><span class="v">24 (0,8/30 kV)</span></div>
      <div class="fact"><span class="k">Subestação</span><span class="v">30/400 kV</span></div>
    </div>
  </div>
  <div class="flag">Projeto de hibridização com a Central Hidroelétrica de Foz Tua: a energia solar produzida é
    injetada na RESP através de uma nova linha de 400 kV até Armamar, partilhando o ponto de ligação da central hídrica, sem alterar a potência de
    ligação à rede. A área desenhada é o polígono SIG oficial (≈632,21 ha), divergente dos ≈723 ha referidos na PDA; a implantação final da Central (painéis e
    inversores) ocupará apenas ≈64 ha desta área.</div>
  <div class="lg-note" style="margin-top:8px;">Fonte: PDA do Projeto da CSF de Penedo, Solar de Antas, Unipessoal
    Lda., julho de 2026 (T08825_01_v3), secções 1.1 e 2.2.1, Quadro 2.1.</div>
`;
areaPolygon.bindPopup("<b>Central Solar Fotovoltaica de Penedo</b><br>Área de estudo ≈ 723 ha (PDA); ≈ 632,21 ha (SIG)<br>142 MWp · ≈ 279 GWh/ano", {maxWidth:260});
areaPolygon.on('click', () => setInfo(areaPanelHtml));
areaPolygon.addTo(layers.area);

/* ---------- CORREDORES DA LINHA ELÉTRICA (ALTERNATIVAS EM ESTUDO) ---------- */
function corridorPanelHtml(name, extra, preliminary = false){
  return `
    <span class="kicker">${preliminary ? "Ligação elétrica — enquadramento preliminar" : "Ligação elétrica — alternativa em estudo"}</span>
    <h3>${name}</h3>
    <div class="panel-block">
      <div class="panel-block-title">Características</div>
      <div class="panel-block-body">
        <div class="fact"><span class="k">Tensão de exploração</span><span class="v">400 kV</span></div>
        <div class="fact"><span class="k">Ligação</span><span class="v">Subestação da CSF de Penedo → Subestação de
              Armamar (REN)</span></div>
        ${extra || ""}
      </div>
    </div>
    <div class="flag">Área de estudo da ligação elétrica de muito alta tensão (LMAT). Os corredores A e B são
      alternativas em análise nesta fase de Definição de Âmbito; o traçado definitivo não está estabelecido nestes dados.
      O conjunto dos corredores abrange também Sernancelhe, Moimenta da Beira e Tabuaço.</div>
    <div class="lg-note" style="margin-top:8px;">Fonte: PDA do Projeto da CSF de Penedo, Solar de Antas, Unipessoal
      Lda., julho de 2026 (T08825_01_v3), secção 2.2.2 e Desenho 1 (Peças Desenhadas).</div>
  `;
}

const corridorALine = L.geoJSON(geometryByLayer.corridorA, {style: {color:"#2F5233", weight:2, fillColor:"#2F5233", fillOpacity:.10}});
corridorALine.bindPopup("<b>Corredor A</b><br>Ligação elétrica em estudo · 400 kV", {maxWidth:240});
corridorALine.on('click', () => setInfo(corridorPanelHtml("Corredor A")));
corridorALine.addTo(layers.corridorA);

const corridorBLine = L.geoJSON(geometryByLayer.corridorB, {style: {color:"#2FA8C4", weight:2, fillColor:"#2FA8C4", fillOpacity:.10}});
corridorBLine.bindPopup("<b>Corredor B</b><br>Ligação elétrica em estudo · 400 kV", {maxWidth:240});
corridorBLine.on('click', () => setInfo(corridorPanelHtml("Corredor B")));
corridorBLine.addTo(layers.corridorB);

const line400 = L.geoJSON(geometryByLayer.line400, {style: {color:"#C4432A", weight:2, fillColor:"#C4432A", fillOpacity:.08, dashArray:"6,5"}});
line400.bindPopup("<b>Área alargada do EGCA (400 kV)</b><br>Área de análise preliminar, não uma terceira alternativa nem um traçado", {maxWidth:260});
line400.on('click', () => setInfo(corridorPanelHtml("Área alargada do EGCA (400 kV)",
  `<div class="fact"><span class="k">Origem</span><span class="v">Estudo de Grandes Condicionamentos Ambientais (EGCA); ≈ 15 900 ha. Não é uma terceira alternativa.</span></div>`, true)));
line400.addTo(layers.line400);

/* Enquadra o mapa com toda a área de estudo e os corredores visíveis */
const allBounds = L.featureGroup([areaPolygon, corridorALine, corridorBLine, line400]).getBounds();
function focusSolarArea(){
  toggleLayer('area', true);
  document.getElementById('ly-area').checked = true;
  map.fitBounds(areaPolygon.getBounds(), {padding:[30,30], maxZoom:14});
  setInfo(areaPanelHtml);
}
function focusAllPenedo(){
  map.fitBounds(allBounds, {padding:[20,20]});
}
focusSolarArea();

/* User-requested visual example, deliberately separate from official geometry. */
layers.example = L.layerGroup();
const exampleNotice = 'Exemplo visual — localização fictícia. Não representa a implantação do projeto, nem confirma aptidão ou autorização destes terrenos. Símbolos sem escala; quantidade e orientação apenas ilustrativas.';
// Vector modules with cell divisions and a tilted rack; illustrative screen scale.
const solarModules = Array.from({length: 12}, (_, index) => {
  const x = (index % 6) * 10;
  const y = Math.floor(index / 6) * 19;
  const cells = Array.from({length: 12}, (_, cell) => {
    const cx = x + 0.8 + (cell % 2) * 4.2;
    const cy = y + 0.9 + Math.floor(cell / 2) * 2.65;
    return `<rect x="${cx}" y="${cy}" width="3.9" height="2.4" rx=".22" fill="${cell % 3 === 0 ? '#183044' : '#112536'}"/>`;
  }).join('');
  return `<rect x="${x}" y="${y}" width="9.5" height="18" rx=".25" fill="#526673" stroke="#bac2c4" stroke-width=".45"/>${cells}<path d="M${x+1} ${y+1}h7.5" stroke="#d6e1e6" stroke-opacity=".45" stroke-width=".35"/>`;
}).join('');
const panelIcon = L.divIcon({
  className: 'solar-example-icon', iconSize: [76, 54], iconAnchor: [38, 27],
  html: `<svg viewBox="0 0 90 64" width="76" height="54" aria-hidden="true">
    <path d="M14 29L73 22L88 49L28 57Z" fill="#101c16" opacity=".12"/>
    <path d="M18 31L73 24L84 46L29 53Z" fill="#0b1712" opacity=".2"/>
    <g stroke="#646c69" stroke-width="1.8"><path d="M19 28v15m23-18v15m22-18v15M26 42l-7 1m30-4l-7 1m29-4l-7 1"/></g>
    <g transform="matrix(1,-.12,.36,.68,8,13)">
      <path d="M0 18H60M0 37H60" stroke="#d0d5d2" stroke-width="2.5"/>
      ${solarModules}
      <path d="M0 0H59.5L73 37H54Z" fill="#b0c7d5" opacity=".06"/>
      <path d="M0 37H59.5" stroke="#687b86" stroke-width="1.4"/>
    </g>
    <rect x="35" y="53" width="20" height="9" rx="2" fill="#ffe4a0" stroke="#927234" stroke-width=".5"/>
    <text x="45" y="60" text-anchor="middle" font-size="6.5" font-family="sans-serif" font-weight="600" fill="#493a1e">EX.</text>
  </svg>`
});
PENEDO_EXAMPLE_POINTS.forEach((point, index) => {
  const title = `Conjunto ilustrativo ${index + 1} — não oficial`;
  const marker = L.marker(point, {icon: panelIcon, title, alt: title, keyboard: true});
  marker.bindPopup(`<strong>${title}</strong><p>${exampleNotice}</p>`, {maxWidth: 280});
  marker.on('click', () => setInfo(`<span class="kicker">Exemplo visual, não oficial</span><h3>${title}</h3><div class="flag">${exampleNotice}</div><p>Este desenho serve apenas para visualizar painéis no mapa, como os símbolos dos aerogeradores. Não corresponde ao número de módulos, às dimensões nem às posições previstas para Penedo.</p>`));
  marker.addTo(layers.example);
});
function toggleSolarExample(visible){
  toggleLayer('example', visible);
  document.getElementById('ly-example').checked = visible;
  document.getElementById('solarExampleNotice').hidden = !visible;
  if (visible) {
    map.fitBounds(L.latLngBounds(PENEDO_EXAMPLE_POINTS), {padding:[80,80], maxZoom:17});
    setInfo(`<span class="kicker">Exemplo visual, não oficial</span><h3>Como podem aparecer painéis no mapa</h3><div class="flag">${exampleNotice}</div><p>Seleciona um dos 12 símbolos para explorar. Cada símbolo é um desenho genérico de um conjunto de painéis, não um módulo do projeto.</p>`);
  } else {
    focusSolarArea();
  }
}
