import { districts } from './market.js';

const labels = [
  ['MANHATTAN', -73.967, 40.774, -0.94], ['QUEENS', -73.925, 40.759, 0],
  ['BROOKLYN', -73.952, 40.704, 0], ['NEW JERSEY', -74.028, 40.754, -0.94],
  ['Hudson River', -74.010, 40.772, -0.96], ['East River', -73.962, 40.728, -0.84],
];
const base = [-73.975, 40.739];

export function stationMatches(data) {
  return Object.fromEntries(districts.map(district => {
    const distance = station => Math.hypot((station.point[0] - district.station[0]) * 0.76, station.point[1] - district.station[1]);
    const nearest = data.stations.reduce((best, station) => !best || distance(station) < distance(best) ? station : best, null);
    return [district.id, nearest && distance(nearest) < 0.004 ? nearest : null];
  }));
}

export function makeMap(data, pixelCanvas, markers, onSelect) {
  const context = pixelCanvas.getContext('2d');
  const parent = pixelCanvas.parentElement;
  let view = { zoom: 1, x: 0, y: 0 };
  let layer = 'accounts';
  let market;
  let selected;
  let results;
  let offset;
  let frame;
  const buttons = districts.map(district => {
    const button = document.createElement('button');
    button.className = 'market-marker';
    button.innerHTML = '<span class="marker-point"></span><span class="marker-label"></span>';
    button.style.setProperty('--marker-color', district.color);
    button.style.setProperty('--dx', `${district.label[0]}px`);
    button.style.setProperty('--dy', `${district.label[1]}px`);
    button.addEventListener('click', () => onSelect(district.id));
    markers.append(button);
    return button;
  });

  function draw() {
    frame = null;
    const { width, height } = parent.getBoundingClientRect();
    const scale = Math.min(width * 10.5, Math.max(3950, height * 11.3)) * view.zoom;
    const ratio = window.devicePixelRatio || 1;
    if (pixelCanvas.width !== Math.round(width * ratio) || pixelCanvas.height !== Math.round(height * ratio)) {
      pixelCanvas.width = Math.round(width * ratio);
      pixelCanvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const project = ([lng, lat]) => [width * 0.49 + (lng - base[0]) * scale * 0.76 + view.x,
      height * (width < 500 ? 0.49 : 0.52) - (lat - base[1]) * scale + view.y];
    function path(points, close = false) {
      if (!points.length) return;
      context.moveTo(...project(points[0]));
      for (const point of points.slice(1)) context.lineTo(...project(point));
      if (close) context.closePath();
    }
    context.fillStyle = '#152029';
    context.fillRect(0, 0, width, height);
    context.beginPath();
    for (const polygon of data.land) for (const ring of polygon) path(ring, true);
    context.fillStyle = '#1e282e';
    context.fill('evenodd');
    context.strokeStyle = '#3b4a4d';
    context.lineWidth = 1.25;
    context.stroke();
    context.beginPath();
    for (const street of data.streets) path(street);
    context.strokeStyle = '#334048';
    context.lineWidth = view.zoom > 1.5 ? 0.85 : 0.6;
    context.stroke();

    if (layer === 'transit') {
      for (const station of data.stations) {
        const [x, y] = project(station.point);
        if (x < 0 || x > width || y < 0 || y > height) continue;
        const size = Math.max(1.5, Math.min(9, Math.sqrt(station.entries ?? 0) / 28));
        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fillStyle = station.entries ? '#6ccbb698' : '#708f95';
        context.fill();
      }
    } else {
      for (const district of districts) {
        const [x, y] = project(district.point);
        const cohort = market?.districts[district.id];
        const amount = layer === 'signals' ? (cohort?.signaled ?? 0) * 3 : cohort?.count ?? 0;
        const radius = (22 + Math.min(120, amount) * 0.26) * Math.sqrt(view.zoom);
        const color = layer === 'signals' ? '#d6a8ff' : district.color;
        const heat = context.createRadialGradient(x, y, 1, x, y, radius);
        heat.addColorStop(0, color + (amount ? '69' : '20'));
        heat.addColorStop(0.36, color + (amount ? '27' : '08'));
        heat.addColorStop(1, color + '00');
        context.fillStyle = heat;
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    }

    for (const [label, lng, lat, angle] of labels) {
      context.save();
      context.translate(...project([lng, lat]));
      context.rotate(angle);
      context.textAlign = 'center';
      context.fillStyle = label.includes('River') ? '#69808e' : '#8b9da4';
      context.font = label.includes('River') ? 'italic 12px Georgia' : '600 10px ui-monospace, monospace';
      context.letterSpacing = label.includes('River') ? '1px' : '3px';
      context.fillText(label, 0, 0);
      context.restore();
    }
    context.font = '600 11px "Segoe UI", sans-serif';
    for (const [i, district] of districts.entries()) {
      const [x, y] = project(district.point);
      const button = buttons[i];
      const moves = results?.districtResults[district.id]?.moves ?? 0;
      const label = district.short + (moves ? ` · ${moves}` : '');
      const labelWidth = context.measureText(label).width + 17;
      const [dx] = district.label;
      const flip = dx > 0 ? x + dx + labelWidth > width : x + dx - labelWidth < 0;
      button.style.left = `${x}px`;
      button.style.top = `${y}px`;
      button.classList.toggle('marker-left', flip ? dx > 0 : dx < 0);
      button.style.setProperty('--dx', `${flip ? -dx : dx}px`);
      button.hidden = x < 12 || x > width - 12 || y < 12 || y > height - 12;
      button.setAttribute('aria-pressed', String(district.id === selected));
      button.setAttribute('aria-label', `Select ${district.name}${moves ? `, ${moves} campaigns` : ''}`);
      button.querySelector('.marker-label').textContent = label;
      if (moves && !button.hidden) {
        context.beginPath();
        context.arc(x, y, 23 + moves * 4, 0, 2 * Math.PI);
        context.strokeStyle = '#f5aa5388';
        context.setLineDash([3, 4]);
        context.stroke();
        context.setLineDash([]);
      }
    }
  }

  function schedule() {
    if (frame == null) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(schedule).observe(parent);
  pixelCanvas.addEventListener('pointerdown', event => {
    offset = [event.clientX - view.x, event.clientY - view.y];
    pixelCanvas.setPointerCapture(event.pointerId);
  });
  pixelCanvas.addEventListener('pointermove', event => {
    if (!offset) return;
    view.x = event.clientX - offset[0];
    view.y = event.clientY - offset[1];
    schedule();
  });
  pixelCanvas.addEventListener('lostpointercapture', () => { offset = null; });
  return {
    update(next) { ({ layer, market, selected, results } = next); schedule(); },
    navigate(action) {
      if (action === 'reset') view = { zoom: 1, x: 0, y: 0 };
      else view.zoom = Math.max(0.62, Math.min(2.8, view.zoom * (action === 'in' ? 1.25 : 0.8)));
      schedule();
    },
  };
}
