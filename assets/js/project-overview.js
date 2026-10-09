(function () {
    'use strict';

    const config = window.PROJECT_MAP;
    if (!config || typeof L === 'undefined') return;

    const map = L.map('map', { zoomControl: true, preferCanvas: true }).setView(config.center, config.zoom || 10);
    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
    });
    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 19
    });
    satellite.addTo(map);

    const layerGroups = {};
    const bounds = [];

    function popupHtml(item) {
        return `<div class="map-popup"><strong>${item.title}</strong>${item.subtitle ? `<p>${item.subtitle}</p>` : ''}${item.note ? `<div class="map-popup-note">${item.note}</div>` : ''}</div>`;
    }

    (config.layers || []).forEach((layer) => {
        const group = L.layerGroup();
        (layer.items || []).forEach((item) => {
            let feature;
            const style = Object.assign({ color: layer.color, weight: 3, fillColor: layer.color, fillOpacity: .18 }, item.style || {});

            if (item.kind === 'marker') {
                feature = L.circleMarker(item.coords, {
                    radius: item.radius || 8,
                    color: layer.color,
                    weight: 3,
                    fillColor: '#fff',
                    fillOpacity: 1
                });
                bounds.push(item.coords);
            } else if (item.kind === 'circle') {
                feature = L.circle(item.coords, Object.assign(style, { radius: item.radius }));
                bounds.push(item.coords);
            } else if (item.kind === 'line') {
                feature = L.polyline(item.coords, Object.assign(style, { fill: false }));
                item.coords.forEach((point) => bounds.push(point));
            } else if (item.kind === 'polygon') {
                feature = L.polygon(item.coords, style);
                item.coords.forEach((point) => bounds.push(point));
            }

            if (!feature) return;
            feature.bindPopup(popupHtml(item), { maxWidth: 310 });
            feature.on('click', () => showInfo(item, layer));
            feature.addTo(group);
        });
        group.addTo(map);
        layerGroups[layer.id] = group;
    });

    if (bounds.length > 1) map.fitBounds(bounds, { padding: [42, 42], maxZoom: config.zoom || 11 });

    window.toggleOverviewLayer = function (id, visible) {
        const layer = layerGroups[id];
        if (!layer) return;
        if (visible) layer.addTo(map); else map.removeLayer(layer);
    };

    function showInfo(item, layer) {
        const panel = document.getElementById('infopanel');
        panel.innerHTML = `<span class="kicker">${layer.label}</span><h3>${item.title}</h3>${item.subtitle ? `<p>${item.subtitle}</p>` : ''}${item.note ? `<div class="flag">${item.note}</div>` : ''}`;
    }

    let satelliteOn = true;
    const basemapLabel = document.getElementById('basemapLabel');
    if (basemapLabel) basemapLabel.textContent = 'Ver mapa base';
    window.toggleOverviewBasemap = function () {
        satelliteOn = !satelliteOn;
        if (satelliteOn) {
            map.removeLayer(street);
            satellite.addTo(map);
        } else {
            map.removeLayer(satellite);
            street.addTo(map);
        }
        document.getElementById('basemapLabel').textContent = satelliteOn ? 'Ver mapa base' : 'Ver satélite';
    };

    setTimeout(() => map.invalidateSize(), 150);
})();
