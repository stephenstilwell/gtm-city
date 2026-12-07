import { mkdir, writeFile } from 'node:fs/promises';

const cursor = new URL('../public/data/nyc.json', import.meta.url);
const period = '2024-10-15';
async function query(host, dataset, format, params) {
  const url = new URL(`https://${host}/resource/${dataset}.${format}`);
  url.search = Object.entries(params).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&');
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    response = await fetch(url, { signal: AbortSignal.timeout(50000) });
    if (response.status !== 503 || attempt === 2) break;
    await response.body.cancel();
    await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
  }
  if (!response.ok) throw new Error(`${dataset} HTTP ${response.status}: ${(await response.text()).slice(0, 400)}`);
  return response.json();
}

async function loadStreets() {
  const features = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 40000; offset += pageSize) {
    const url = new URL('https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/ArcGIS/rest/services/DCM_Street_Center_Line/FeatureServer/0/query');
    url.search = new URLSearchParams({
      f: 'geojson', where: '1=1', geometry: '-74.052,40.672,-73.899,40.805',
      geometryType: 'esriGeometryEnvelope', spatialRel: 'esriSpatialRelIntersects', inSR: 4326, outSR: 4326,
      resultOffset: offset, resultRecordCount: pageSize, geometryPrecision: 5,
    });
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    const page = await response.json();
    if (!response.ok || !Array.isArray(page.features)) throw new Error(`Street centerline request failed: HTTP ${response.status}, ${JSON.stringify(page.error ?? '')}`);
    features.push(...page.features);
    if (page.features.length < pageSize && !page.properties?.exceededTransferLimit) return features;
  }
  throw new Error('Street pagination exceeded the expected snapshot size.');
}

const [boroughs, streets, stations, entries] = await Promise.all([
  query('data.cityofnewyork.us', 'gthc-hcne', 'geojson', { $limit: 5 }),
  loadStreets(),
  query('data.ny.gov', '5f5g-n3cz', 'json', { $limit: 600 }),
  query('data.ny.gov', 'wujg-7c2s', 'json', {
    $select: 'station_complex_id,sum(ridership) as entries', $group: 'station_complex_id',
    $where: `transit_timestamp >= '${period}T00:00:00' AND transit_timestamp < '2024-10-16T00:00:00' AND transit_mode = 'subway'`,
    $limit: 600,
  }),
]);

const ridership = new Map(entries.map(row => [String(row.station_complex_id), Number(row.entries)]));
const round = ([lng, lat]) => [Number(lng.toFixed(5)), Number(lat.toFixed(5))];
function compress(points, distance) {
  return points.reduce((result, point, index) => {
    const previous = result.at(-1);
    if (!previous || index === points.length - 1 || Math.hypot(point[0] - previous[0], point[1] - previous[1]) >= distance) {
      result.push(round(point));
    }
    return result;
  }, []);
}
const map = {
  period,
  land: boroughs.features.flatMap(({ geometry }) =>
    (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
      .map(polygon => polygon.map(ring => compress(ring, 0.00013)).filter(ring => ring.length >= 4))
      .filter(polygon => polygon.length)),
  streets: streets.flatMap(({ geometry }) => !geometry ? [] :
    (geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates)
      .filter(line => line.some(([lng, lat]) => lng >= -74.052 && lng <= -73.899 && lat >= 40.672 && lat <= 40.805))
      .map(line => compress(line, 0.00013))),
  stations: stations.flatMap(row => {
    const id = String(row.complex_id ?? row.station_complex_id);
    const lng = Number(row.gtfs_longitude ?? row.longitude);
    const lat = Number(row.gtfs_latitude ?? row.latitude);
    return Number.isFinite(lng) && Number.isFinite(lat) ? [{
      id, name: row.stop_name ?? row.station_complex ?? row.station_name,
      routes: row.daytime_routes ?? '', point: round([lng, lat]), entries: ridership.get(id) ?? null,
    }] : [];
  }),
};
map.stations = [...new Map(map.stations.map(station => [station.id, station])).values()];
if (map.land.length < 5 || map.streets.length < 500 || map.stations.length < 300 ||
    map.stations.filter(station => Number.isFinite(station.entries)).length < 300 ||
    map.stations.some(station => !station.name)) {
  throw new Error(`Unexpected dataset shape: ${map.land.length} land, ${map.streets.length} streets, ${map.stations.length} stations, ${ridership.size} ridership rows. First station columns: ${Object.keys(stations[0] ?? {})}`);
}
await mkdir(new URL('.', cursor), { recursive: true });
await writeFile(cursor, JSON.stringify(map) + '\n');
console.log(`Saved ${map.land.length} land polygons, ${map.streets.length} street lines, and ${map.stations.length} station complexes.`);
