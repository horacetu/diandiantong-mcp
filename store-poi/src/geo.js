const EARTH_RADIUS = 6_371_000;
const radians = (degrees) => (degrees * Math.PI) / 180;

/** 两点间的直线距离（米）。两点要用同一种坐标系，接口返回的是 GCJ-02。 */
export function distance(a, b) {
  const h = Math.sin(radians(b.lat - a.lat) / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 候选点位 radius 米内的门店，由近到远，附带 distance（米）。没有坐标的门店不计入。 */
export function nearby(stores, point, radius) {
  return stores
    .filter((store) => store.lng && store.lat)
    .map((store) => ({ ...store, distance: Math.round(distance(point, { lng: Number(store.lng), lat: Number(store.lat) })) }))
    .filter((store) => store.distance <= radius)
    .sort((a, b) => a.distance - b.distance);
}
