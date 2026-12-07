import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const projectBounds = (x, y) => x > -74.09 && x < -73.86 && y > 40.62 && y < 40.84;
const toleranceSquared = 0.00011 ** 2;

function simplify(points) {
  const last = points.length - 1;
  const keep = new Set([0, last]);
  const inspect = [[0, last]];
  while (inspect.length) {
    const [start, end] = inspect.pop();
    const [x, y] = points[start];
    const dx = points[end][0] - x;
    const dy = points[end][1] - y;
    const segmentLength = dx * dx + dy * dy;
    let furthest = toleranceSquared;
    let keepIndex;
    for (let i = start + 1; i < end; i++) {
      const [px, py] = points[i];
      const t = segmentLength ? Math.min(1, Math.max(0, ((px - x) * dx + (py - y) * dy) / segmentLength)) : 0;
      const distance = (px - x - t * dx) ** 2 + (py - y - t * dy) ** 2;
      if (distance > furthest) { furthest = distance; keepIndex = i; }
    }
    if (keepIndex !== undefined) {
      keep.add(keepIndex);
      inspect.push([start, keepIndex], [keepIndex, end]);
    }
  }
  return points.filter((_, index) => keep.has(index)).map(point => point.slice(0, 2).map(value => Number(value.toFixed(5))));
}

export function compactRoutes(features) {
  return features.map(lines => lines.filter(line => line.length >= 2 && line.some(([x, y]) => projectBounds(x, y)))
    .map(simplify)).filter(lines => lines.length);
}

async function main() {
  const response = await fetch('https://data.ny.gov/resource/s692-irgq.geojson?$limit=200', { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`MTA service lines HTTP ${response.status}`);
  const payload = await response.json();
  const routes = compactRoutes(payload.features.flatMap(({ geometry }) => {
    if (geometry?.type === 'MultiLineString') return [geometry.coordinates];
    if (geometry?.type === 'LineString') return [[geometry.coordinates]];
    return [];
  }));
  if (routes.length < 12) throw new Error(`Unexpected MTA route snapshot: ${routes.length} lines.`);
  await writeFile(new URL('../public/data/routes.json', import.meta.url), JSON.stringify(routes) + '\n');
  console.log(`Saved ${routes.length} simplified MTA service line features.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
