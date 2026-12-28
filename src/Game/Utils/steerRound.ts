import type * as THREE from 'three';

export function steerRound(
  from: THREE.Vector3Like,
  target: THREE.Vector3,
  centre: THREE.Vector3Like,
  room: number,
): void {
  const routeX = target.x - from.x;
  const routeY = target.y - from.y;
  const routeZ = target.z - from.z;
  const length = Math.hypot(routeX, routeY, routeZ);
  if (length < 1e-4) return;
  const aheadX = routeX / length;
  const aheadY = routeY / length;
  const aheadZ = routeZ / length;
  const along =
    (centre.x - from.x) * aheadX +
    (centre.y - from.y) * aheadY +
    (centre.z - from.z) * aheadZ;
  if (along <= 0 || along >= length) return;
  let outX = from.x + aheadX * along - centre.x;
  let outZ = from.z + aheadZ * along - centre.z;
  const outY = from.y + aheadY * along - centre.y;
  if (Math.hypot(outX, outY, outZ) >= room) return;
  if (outX * outX + outZ * outZ < 1e-4) {
    outX = -aheadZ;
    outZ = aheadX;
  }
  if (outX * outX + outZ * outZ < 1e-4) {
    outX = 1;
    outZ = 0;
  }
  const out = Math.hypot(outX, outZ);
  target.x = centre.x + (outX / out) * room;
  target.z = centre.z + (outZ / out) * room;
}
