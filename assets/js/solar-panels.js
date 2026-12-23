/* Filas ilustrativas de painéis solares recortadas dentro de uma área
   oficial (vedação ou área de estudo). A disposição exata das mesas não
   consta da geometria oficial destes projetos: as filas são geradas pelo
   site apenas para mostrar o impacto visual, com orientação conforme a
   estrutura conhecida (seguidores de um eixo = filas norte-sul; mesas
   fixas/genéricas = filas este-oeste) e espaçamento escolhido para a
   cobertura desenhada ser compatível com a área de painéis conhecida.
   Só desenha a área visível e apenas ao aproximar, por desempenho. */
(function () {
  'use strict';
  var PANEL_FILL = '#1d3a52', PANEL_EDGE = '#0f2436', CELL_LINE = '#7fa3bd';

  function pointInRing(lat, lon, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][1], yi = ring[i][0], xj = ring[j][1], yj = ring[j][0];
      if (((yi > lat) !== (yj > lat)) &&
          (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  /* rings: [[[lat,lon],...], ...]; opts: {orientation:'NS'|'EW',
     spacingM, widthM, minZoom, popupHtml, onClick} */
  window.addIllustrativeSolarRows = function (map, rings, opts) {
    var layer = L.layerGroup();
    var enabled = true;
    var spacing = opts.spacingM || 7, width = opts.widthM || 3;
    var minZoom = opts.minZoom || 14, ns = opts.orientation === 'NS';

    function update() {
      layer.clearLayers();
      if (!enabled || map.getZoom() < minZoom) return;
      var b = map.getBounds().pad(0.1);
      var lat0 = (b.getSouth() + b.getNorth()) / 2;
      var mLat = 111320, mLon = 111320 * Math.cos(lat0 * Math.PI / 180);
      var strips = [], cellSegs = [];
      var step = 30; // metros entre amostras ao longo da fila
      var drawCells = map.getZoom() >= 16;

      function emitRun(a, bEnd, fixed, halfW) {
        // a..bEnd ao longo da fila (metros relativos), fixed = posição da fila
        var len = bEnd - a;
        if (len < step) return;
        function pt(along, across) {
          return ns
            ? [lat0 + along / mLat, fixed + across / mLon]
            : [fixed + across / mLat, (b.getWest() + b.getEast()) / 2 + along / mLon];
        }
        strips.push([pt(a, -halfW), pt(bEnd, -halfW), pt(bEnd, halfW), pt(a, halfW)]);
        if (drawCells) {
          for (var s = a + 12; s < bEnd - 4 && cellSegs.length < 6000; s += 12) {
            cellSegs.push([pt(s, -halfW), pt(s, halfW)]);
          }
        }
      }

      var alongMin, alongMax, acrossMin, acrossMax, lon0 = (b.getWest() + b.getEast()) / 2;
      if (ns) {
        alongMin = (b.getSouth() - lat0) * mLat; alongMax = (b.getNorth() - lat0) * mLat;
        acrossMin = b.getWest(); acrossMax = b.getEast();
      } else {
        alongMin = (b.getWest() - lon0) * mLon; alongMax = (b.getEast() - lon0) * mLon;
        acrossMin = b.getSouth(); acrossMax = b.getNorth();
      }
      var acrossStepDeg = spacing / (ns ? mLon : mLat);
      var start = Math.floor(acrossMin / acrossStepDeg) * acrossStepDeg;
      for (var fixed = start; fixed <= acrossMax; fixed += acrossStepDeg) {
        var runStart = null;
        for (var along = alongMin; along <= alongMax; along += step) {
          var lat = ns ? lat0 + along / mLat : fixed;
          var lon = ns ? fixed : lon0 + along / mLon;
          var inside = rings.some(function (r) { return pointInRing(lat, lon, r); });
          if (inside && runStart === null) runStart = along;
          if (!inside && runStart !== null) { emitRun(runStart, along, fixed, width / 2); runStart = null; }
        }
        if (runStart !== null) emitRun(runStart, alongMax, fixed, width / 2);
      }
      if (!strips.length) return;
      var poly = L.polygon(strips, {
        color: PANEL_EDGE, weight: 0.5, fillColor: PANEL_FILL, fillOpacity: 0.88,
        renderer: L.canvas()
      });
      if (opts.popupHtml) poly.bindPopup(opts.popupHtml, { maxWidth: 300 });
      if (opts.onClick) poly.on('click', opts.onClick);
      poly.addTo(layer);
      if (cellSegs.length) {
        L.polyline(cellSegs, { color: CELL_LINE, weight: 0.6, opacity: 0.7, renderer: L.canvas() }).addTo(layer);
      }
    }

    map.on('zoomend moveend', update);
    layer.addTo(map);
    update();
    return {
      layer: layer,
      setEnabled: function (v) {
        enabled = v;
        if (v) { layer.addTo(map); update(); } else { map.removeLayer(layer); }
      }
    };
  };
})();
