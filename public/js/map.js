// Small slippy map (no library): satellite or street tiles, camp polygons on top, drag to pan,
// buttons/wheel to zoom. Tiles: Esri World Imagery (aerial) and OpenStreetMap (live map).
const TILE = 256;
const SOURCES = {
  aerial: { url: (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x, credit: 'Imagery © Esri, Maxar, Earthstar Geographics', max: 19 },
  map: { url: (z, x, y) => 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png', credit: '© OpenStreetMap contributors', max: 19 }
};
const project = (lat, lng, z) => {
  const s = TILE * Math.pow(2, z), sin = Math.sin(lat * Math.PI / 180);
  return [(lng + 180) / 360 * s, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s];
};
const unproject = (x, y, z) => {
  const s = TILE * Math.pow(2, z), n = Math.PI - 2 * Math.PI * y / s;
  return [180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), x / s * 360 - 180];
};

// view: {center:[lat,lng], zoom, mode}; it is updated in place as the user pans/zooms.
export function drawMap(el, view, polygons, onPick) {
  if (!el) return;
  const src = SOURCES[view.mode] || SOURCES.aerial;
  const W = el.clientWidth, Hh = el.clientHeight;
  el.innerHTML = '';
  const tiles = document.createElement('div');
  tiles.className = 'map-tiles';
  el.appendChild(tiles);
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'map-svg');
  svg.setAttribute('width', W); svg.setAttribute('height', Hh);
  el.appendChild(svg);
  const credit = document.createElement('span');
  credit.className = 'map-credit'; credit.textContent = src.credit;
  el.appendChild(credit);

  function paint() {
    const z = view.zoom;
    const [cx, cy] = project(view.center[0], view.center[1], z);
    const ox = cx - W / 2, oy = cy - Hh / 2;
    tiles.innerHTML = '';
    const n = Math.pow(2, z);
    for (let tx = Math.floor(ox / TILE); tx <= Math.floor((ox + W) / TILE); tx++) {
      for (let ty = Math.floor(oy / TILE); ty <= Math.floor((oy + Hh) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        const img = document.createElement('img');
        img.alt = ''; img.draggable = false; img.loading = 'lazy';
        img.src = src.url(z, ((tx % n) + n) % n, ty);
        img.style.left = (tx * TILE - ox) + 'px'; img.style.top = (ty * TILE - oy) + 'px';
        img.onerror = () => { img.style.visibility = 'hidden'; };
        tiles.appendChild(img);
      }
    }
    svg.innerHTML = '';
    polygons.forEach((p) => {
      const pts = p.pts.map(([la, ln]) => { const [x, y] = project(la, ln, z); return (x - ox).toFixed(1) + ',' + (y - oy).toFixed(1); }).join(' ');
      const poly = document.createElementNS(svgNS, 'polygon');
      poly.setAttribute('points', pts);
      poly.setAttribute('class', 'camp-poly ' + p.tone + (p.on ? ' on' : ''));
      poly.setAttribute('tabindex', '0');
      poly.setAttribute('role', 'button');
      poly.setAttribute('aria-label', p.label);
      const t = document.createElementNS(svgNS, 'title'); t.textContent = p.label; poly.appendChild(t);
      poly.addEventListener('click', (e) => { e.stopPropagation(); if (!moved && onPick) onPick(p.id); });
      poly.addEventListener('keydown', (e) => { if (e.key === 'Enter' && onPick) onPick(p.id); });
      svg.appendChild(poly);
      if (z >= 16 && p.short) {
        const c = p.pts.reduce((a, q) => [a[0] + q[0] / p.pts.length, a[1] + q[1] / p.pts.length], [0, 0]);
        const [x, y] = project(c[0], c[1], z);
        const tx = document.createElementNS(svgNS, 'text');
        tx.setAttribute('x', x - ox); tx.setAttribute('y', y - oy + 4); tx.setAttribute('class', 'camp-lbl');
        tx.textContent = p.short; svg.appendChild(tx);
      }
    });
  }
  // drag to pan
  let drag = null, moved = false;
  el.onpointerdown = (e) => { if (e.target.closest('button,a')) return; drag = { x: e.clientX, y: e.clientY, c: project(view.center[0], view.center[1], view.zoom) }; moved = false; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    view.center = unproject(drag.c[0] - dx, drag.c[1] - dy, view.zoom);
    paint();
  };
  el.onpointerup = () => { drag = null; setTimeout(() => { moved = false; }, 0); };
  el.onwheel = (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1 : -1); };
  function zoomBy(d) { view.zoom = Math.max(12, Math.min(src.max, view.zoom + d)); paint(); }
  el.zoomBy = zoomBy;
  paint();
}
