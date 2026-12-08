import { districts } from './market.js';

const labels = [
  ['MANHATTAN', -73.967, 40.774, -0.94], ['QUEENS', -73.925, 40.759, 0],
  ['BROOKLYN', -73.952, 40.704, 0], ['NEW JERSEY', -74.028, 40.754, -0.94],
  ['Hudson River', -74.010, 40.772, -0.96], ['East River', -73.962, 40.728, -0.84],
];
const base = [-73.975, 40.7315];

export function stationMatches(data) {
  return Object.fromEntries(districts.map(district => {
    const distance = station => Math.hypot((station.point[0] - district.station[0]) * 0.76, station.point[1] - district.station[1]);
    const nearest = data.stations.reduce((best, station) => !best || distance(station) < distance(best) ? station : best, null);
    return [district.id, nearest && distance(nearest) < 0.004 ? nearest : null];
  }));
}

export function makeMap(data, pixelCanvas, markers, onSelect) {
  const context = pixelCanvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const baseContext = backdrop.getContext('2d');
  const parent = pixelCanvas.parentElement;
  let view = { zoom: 1, x: 0, y: 0 };
  let layer = 'accounts';
  let market;
  let selected;
  let result;
  let events = [];
  let cursor = 0;
  let pitched = false;
  let offset;
  let frame;
  let backdropKey;
  const buildings = [...(data.buildings ?? [])].sort((a, b) => b[1][0][1] - a[1][0][1]);
  const buttons = districts.map(district => {
    const button = document.createElement('button');
    button.className = 'market-marker';
    button.innerHTML = '<span class="marker-point"></span><span class="marker-label"></span>';
    button.style.setProperty('--marker-color', district.color);
    button.style.setProperty('--dx', `${district.label[0]}px`);
    button.addEventListener('click', () => onSelect(district.id));
    markers.append(button);
    return button;
  });

  function draw() {
    frame = null;
    const { width, height } = parent.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.min(width * (width < 500 ? 9 : 10.5), Math.max(3950, height * 11.3)) * view.zoom;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (pixelCanvas.width !== Math.round(width * ratio) || pixelCanvas.height !== Math.round(height * ratio)) {
      pixelCanvas.width = Math.round(width * ratio);
      pixelCanvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const project = ([lng, lat]) => [width * 0.49 + (lng - base[0]) * scale * 0.76 + view.x,
      height * (pitched ? 0.56 : (width < 500 ? 0.47 : 0.5)) -
      (lat - base[1]) * scale * (pitched ? 0.65 : 1) + view.y];
    function path(points, close = false, target = context) {
      if (!points.length) return;
      target.moveTo(...project(points[0]));
      for (let index = 1; index < points.length; index++) target.lineTo(...project(points[index]));
      if (close) target.closePath();
    }
    const nextBackdrop = [width, height, ratio, pitched, view.zoom, view.x, view.y].join('/');
    if (backdropKey !== nextBackdrop) {
      backdropKey = nextBackdrop;
      backdrop.width = pixelCanvas.width;
      backdrop.height = pixelCanvas.height;
      baseContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      const water = baseContext.createLinearGradient(0, 0, width, height);
      water.addColorStop(0, '#172832');
      water.addColorStop(1, '#0d1a22');
      baseContext.fillStyle = water;
      baseContext.fillRect(0, 0, width, height);
      baseContext.beginPath();
      for (const polygon of data.land) for (const ring of polygon) path(ring, true, baseContext);
      baseContext.fillStyle = '#252e31';
      baseContext.fill('evenodd');
      baseContext.strokeStyle = '#56615c';
      baseContext.lineWidth = 1.15;
      baseContext.stroke();
      baseContext.beginPath();
      for (const street of data.streets) path(street, false, baseContext);
      baseContext.strokeStyle = '#3a4547';
      baseContext.lineWidth = view.zoom > 1.5 ? 0.85 : 0.6;
      baseContext.stroke();
      if (pitched) drawBuildings();
    }
    context.drawImage(backdrop, 0, 0, width, height);

    function drawBuildings() {
      const wall = ([x1, y1], [x2, y2], roof) => {
        baseContext.beginPath();
        baseContext.moveTo(x1, y1);
        baseContext.lineTo(x2, y2);
        baseContext.lineTo(x2, y2 - roof);
        baseContext.lineTo(x1, y1 - roof);
        baseContext.closePath();
        baseContext.fillStyle = x2 > x1 ? '#49504b' : '#2d393e';
        baseContext.fill();
      };
      for (const [roofHeight, outline] of buildings) {
        const points = outline.map(project);
        const [x, y] = points[0];
        const roof = Math.min(height * 0.19, roofHeight * scale * 0.000016);
        if (x < -25 || x > width + 25 || y < -25 || y - roof > height + 25) continue;
        for (const [index, point] of points.entries()) wall(point, points[(index + 1) % points.length], roof);
        baseContext.beginPath();
        baseContext.moveTo(points[0][0], points[0][1] - roof);
        for (const [a, b] of points) baseContext.lineTo(a, b - roof);
        baseContext.closePath();
        baseContext.fillStyle = '#58615b';
        baseContext.fill();
        baseContext.strokeStyle = '#84877a88';
        baseContext.lineWidth = 0.55;
        baseContext.stroke();
      }
    }

    if (layer === 'transit') {
      context.beginPath();
      for (const route of data.routes) for (const line of route) path(line);
      context.lineWidth = 2;
      context.strokeStyle = '#53b3a67f';
      context.stroke();
      for (const station of data.stations) {
        const [x, y] = project(station.point);
        if (x < 0 || x > width || y < 0 || y > height) continue;
        const size = Math.max(1.5, Math.min(9, Math.sqrt(station.entries ?? 0) / 28));
        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fillStyle = station.entries ? '#6ccbb698' : '#708f95';
        context.fill();
      }
    } else if (layer === 'events') {
      for (const event of events) {
        const district = districts.find(item => item.id === event.district);
        const [x, y] = project(district.point);
        const active = cursor >= event.start && cursor <= event.end;
        const station = project(district.station);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(...station);
        context.lineWidth = 2;
        context.strokeStyle = event.competing ? '#e79c93' : '#9fbcff';
        context.setLineDash([3, 4]);
        context.stroke();
        context.setLineDash([]);
        for (const radius of [24, 36]) {
          context.beginPath();
          context.ellipse(x, y, radius, radius * (pitched ? .55 : 1), 0, 0, Math.PI * 2);
          context.strokeStyle = event.competing ? (active ? '#f49d92dd' : '#f49d9242') : (active ? '#9fbcffdd' : '#9fbcff42');
          context.stroke();
        }
      }
    } else {
      for (const district of districts) {
        const [x, y] = project(district.point);
        const cohort = market?.districts[district.id];
        const amount = layer === 'signals' ? (cohort?.signaled ?? 0) * 3 : cohort?.count ?? 0;
        const radius = (18 + Math.min(150, amount) * 0.28) * Math.sqrt(view.zoom);
        const color = layer === 'signals' ? '#d6a8ff' : district.color;
        const heat = context.createRadialGradient(x, y, 1, x, y, radius);
        heat.addColorStop(0, color + (amount ? '69' : '20'));
        heat.addColorStop(0.36, color + (amount ? '27' : '08'));
        heat.addColorStop(1, color + '00');
        context.fillStyle = heat;
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    }

    for (const campaign of result?.campaigns ?? []) {
      if (cursor < campaign.day || cursor > campaign.due) continue;
      const district = districts.find(item => item.id === campaign.district);
      const [x, y] = project(district.point);
      const radius = 22 + ((cursor - campaign.day) / campaign.channel.lag) * 20;
      context.beginPath();
      context.ellipse(x, y, radius, radius * (pitched ? .55 : 1), 0, 0, Math.PI * 2);
      context.strokeStyle = campaign.channel.color + 'ac';
      context.lineWidth = cursor === campaign.day ? 2.4 : 1.2;
      context.stroke();
      if (campaign.channel.id === 'subway') {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(...project(stationByDistrict[district.id]?.point ?? district.station));
        context.stroke();
      }
    }

    function drawColumn(x, y, lift, color) {
      if (!lift) return;
      const spread = 13;
      const top = y - lift;
      const face = (points, fill) => {
        context.beginPath();
        context.moveTo(...points[0]);
        for (const point of points.slice(1)) context.lineTo(...point);
        context.closePath();
        context.fillStyle = fill;
        context.fill();
      };
      face([[x - spread, top], [x, top + 6], [x, y + 6], [x - spread, y]], color + '6e');
      face([[x, top + 6], [x + spread, top], [x + spread, y], [x, y + 6]], color + 'b8');
      face([[x - spread, top], [x, top - 6], [x + spread, top], [x, top + 6]], color);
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
    const amounts = districts.map(district => {
      const cohort = market?.districts[district.id];
      if (layer === 'signals') return cohort?.signaled ?? 0;
      if (layer === 'transit') return stationByDistrict[district.id]?.entries ?? 0;
      if (layer === 'events') return events.filter(event => event.district === district.id && cursor >= event.start && cursor <= event.end).length;
      return cohort?.count ?? 0;
    });
    const largest = Math.max(1, ...amounts);
    for (const [i, district] of districts.entries()) {
      const [x, y] = project(district.point);
      const button = buttons[i];
      const moves = result?.campaigns.filter(item => item.district === district.id) ?? [];
      const live = moves.filter(item => cursor > 0 && cursor >= item.day);
      const amount = amounts[i];
      const lift = pitched && amount ? 15 + Math.sqrt(amount / largest) * Math.min(59, height * 0.13) : 0;
      const markerY = y - lift;
      const metricColor = { signals: '#d6a8ff', transit: '#6ccbb6', events: '#9fbcff', accounts: district.color }[layer];
      drawColumn(x, y, lift, metricColor);
      const count = pitched && amount ? ` · ${amount >= 1000 ? (amount / 1000).toFixed(1) + 'K' : amount}` : moves.length ? ` · ${moves.length}` : '';
      const label = district.short + count;
      const labelWidth = context.measureText(label).width + 17;
      const [dx, dy] = district.label;
      const leftEdge = x + dx - labelWidth;
      const tuck = dx < 0 && dy > 18 && leftEdge < 4 && leftEdge > -22;
      const flip = !tuck && (dx > 0 ? x + dx + labelWidth > width : leftEdge < 0);
      button.style.left = `${x}px`;
      button.style.top = `${markerY}px`;
      button.dataset.live = String(live.length);
      if (cursor > 0 && moves.some(move => move.day === cursor) && button.dataset.lastPulse !== String(cursor)) {
        button.dataset.lastPulse = String(cursor);
        button.classList.remove('campaign-pulse');
        requestAnimationFrame(() => button.classList.add('campaign-pulse'));
      } else if (cursor === 0) {
        delete button.dataset.lastPulse;
        button.classList.remove('campaign-pulse');
      }
      button.classList.toggle('marker-left', flip ? dx > 0 : dx < 0);
      button.style.setProperty('--dx', `${tuck ? dx + 4 - leftEdge : flip ? -dx : dx}px`);
      button.style.setProperty('--dy', `${flip && dx < 0 && dy > 0 ? -dy : dy}px`);
      button.hidden = x < 12 || x > width - 12 || markerY < 12 || markerY > height - 12;
      button.setAttribute('aria-pressed', String(district.id === selected));
      button.setAttribute('aria-label', `Select ${district.name}${moves.length ? `, ${moves.length} campaigns` : ''}`);
      button.querySelector('.marker-label').textContent = label;
      if (moves.length && !button.hidden) {
        context.beginPath();
        context.ellipse(x, y, 23 + moves.length * 4, pitched ? 12 : 23 + moves.length * 4, 0, 0, 2 * Math.PI);
        context.strokeStyle = live.length ? '#f5aa53dd' : '#f5aa5370';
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
  const stationByDistrict = stationMatches(data);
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
    update(next) { ({ layer, market, selected, result, events, cursor } = next); schedule(); },
    navigate(action) {
      if (action === 'pitch') pitched = !pitched;
      else if (action === 'reset') { view = { zoom: 1, x: 0, y: 0 }; pitched = false; }
      else view.zoom = Math.max(0.62, Math.min(2.8, view.zoom * (action === 'in' ? 1.25 : 0.8)));
      schedule();
      return pitched;
    },
  };
}
