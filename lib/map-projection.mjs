/**
 * Latitude/longitude <-> map units for the two property maps.
 *
 * One module, imported by BOTH `scripts/build_map.mjs` (which traces the
 * geography into this projection) and `components/sections/PropertyMap.tsx`
 * (which places every label with it). Plain JavaScript because node runs the
 * build script directly; `allowJs` lets the TypeScript side import it. Two
 * copies of this arithmetic would be two chances for a gate to drift off its
 * road.
 *
 * The projection is equirectangular about a reference latitude: x grows with
 * longitude scaled by cos(latRef), y grows southward. Over a 50 km map at 20°N
 * its error against the true sphere is far below one map unit. North is up and
 * a kilometre is the same length in every direction, which is what makes a
 * scale bar honest.
 *
 * @typedef {{ lat: number, lon: number }} GeoPoint
 * @typedef {{ lonMin: number, latMax: number, latRef: number, unitsPerDegree: number }} MapGeo
 */

/** Kilometres in one degree of latitude (and of longitude at the equator). */
export const KM_PER_DEGREE = 111.32;

const RAD = Math.PI / 180;

/**
 * @param {MapGeo} geo
 * @param {GeoPoint} p
 * @returns {{ x: number, y: number }}
 */
export function project(geo, p) {
  return {
    x: (p.lon - geo.lonMin) * Math.cos(geo.latRef * RAD) * geo.unitsPerDegree,
    y: (geo.latMax - p.lat) * geo.unitsPerDegree,
  };
}

/**
 * @param {MapGeo} geo
 * @param {{ x: number, y: number }} q
 * @returns {GeoPoint}
 */
export function unproject(geo, q) {
  return {
    lat: geo.latMax - q.y / geo.unitsPerDegree,
    lon: geo.lonMin + q.x / (Math.cos(geo.latRef * RAD) * geo.unitsPerDegree),
  };
}

/** @param {MapGeo} geo @returns {number} map units in one kilometre */
export function unitsPerKm(geo) {
  return geo.unitsPerDegree / KM_PER_DEGREE;
}

/** @param {GeoPoint} a @param {GeoPoint} b @returns {number} */
export function distanceKm(a, b) {
  const meanLat = ((a.lat + b.lat) / 2) * RAD;
  return Math.hypot((b.lon - a.lon) * Math.cos(meanLat), b.lat - a.lat) * KM_PER_DEGREE;
}

/**
 * The smallest north-up, true-scale frame holding every point plus a margin,
 * `width` units wide.
 *
 * Give `height` too and the viewBox is fixed at exactly `width` × `height`:
 * the scale is the largest at which the points and their margin fit BOTH ways,
 * and the content is centred on the other axis. Mahua Tola's map uses it to keep
 * the live site's 660 × 484 frame (client, 21 Dec 2026): Tadoba is taller than
 * it is wide, so its height binds and it sits centred with open country either
 * side. Without `height` the result is exactly what it always was.
 *
 * @param {readonly GeoPoint[]} points
 * @param {{ marginKm: number, width: number, height?: number }} opts
 * @returns {{ geo: MapGeo, viewBox: { width: number, height: number } }}
 */
export function frameFor(points, { marginKm, width, height: fixedHeight }) {
  let latMin = Infinity;
  let latMax = -Infinity;
  let lonMin = Infinity;
  let lonMax = -Infinity;
  for (const p of points) {
    latMin = Math.min(latMin, p.lat);
    latMax = Math.max(latMax, p.lat);
    lonMin = Math.min(lonMin, p.lon);
    lonMax = Math.max(lonMax, p.lon);
  }
  const latRef = (latMin + latMax) / 2;
  const cos = Math.cos(latRef * RAD);
  const dLat = marginKm / KM_PER_DEGREE;
  const dLon = marginKm / (KM_PER_DEGREE * cos);
  latMin -= dLat;
  latMax += dLat;
  lonMin -= dLon;
  lonMax += dLon;
  if (fixedHeight === undefined) {
    const unitsPerDegree = width / ((lonMax - lonMin) * cos);
    const height = Math.round((latMax - latMin) * unitsPerDegree);
    return { geo: { lonMin, latMax, latRef, unitsPerDegree }, viewBox: { width, height } };
  }
  const unitsPerDegree = Math.min(width / ((lonMax - lonMin) * cos), fixedHeight / (latMax - latMin));
  // Whatever room the binding axis leaves on the other, split evenly either side.
  const padLon = (width / (unitsPerDegree * cos) - (lonMax - lonMin)) / 2;
  const padLat = (fixedHeight / unitsPerDegree - (latMax - latMin)) / 2;
  return {
    geo: { lonMin: lonMin - padLon, latMax: latMax + padLat, latRef, unitsPerDegree },
    viewBox: { width, height: fixedHeight },
  };
}
