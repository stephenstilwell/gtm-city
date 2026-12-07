import { writeFile } from 'node:fs/promises';

const endpoint = 'https://data.cityofnewyork.us/resource/5zhs-2jue.geojson';
const response = await fetch(endpoint + '?$select=the_geom,height_roof&$where=height_roof%20%3E%3D%20200&$order=height_roof%20DESC,objectid&$limit=440',
  { signal: AbortSignal.timeout(35000) });
if (!response.ok) throw new Error(`NYC building footprints HTTP ${response.status}`);
const body = await response.json();
const buildings = body.features.flatMap(feature => {
  const height = Number(feature.properties.height_roof);
  if (!Number.isFinite(height) || height < 200) return [];
  const polygons = feature.geometry?.type === 'MultiPolygon' ? feature.geometry.coordinates
    : feature.geometry?.type === 'Polygon' ? [feature.geometry.coordinates] : [];
  return polygons.flatMap(([ring]) => {
    if (!ring?.length || !ring.some(([x, y]) => x >= -74.06 && x <= -73.9 && y >= 40.675 && y <= 40.805)) return [];
    return [[height, ring.slice(0, -1).map(point => point.slice(0, 2).map(value => Number(value.toFixed(6))))]];
  });
});
if (buildings.length < 200) throw new Error(`Unexpected NYC building snapshot: ${buildings.length} roof outlines.`);
await writeFile(new URL('../public/data/buildings.json', import.meta.url), JSON.stringify(buildings) + '\n');
console.log(`Saved ${buildings.length} NYC building roof outlines.`);
