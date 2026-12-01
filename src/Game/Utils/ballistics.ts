import type * as THREE from 'three';

export function solveLaunchVelocity(
  origin: THREE.Vector3,
  target: THREE.Vector3,
  speed: number,
  gravity: number,
  out: THREE.Vector3,
): boolean {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const range = Math.hypot(dx, dz);
  if (range < 1e-4) {
    out.set(0, dy >= 0 ? speed : -speed, 0);
    return true;
  }

  const speedSquared = speed * speed;
  const discriminant =
    speedSquared * speedSquared -
    gravity * (gravity * range * range + 2 * dy * speedSquared);
  if (discriminant < 0) return false;

  const angle = Math.atan(
    (speedSquared - Math.sqrt(discriminant)) / (gravity * range),
  );
  const horizontal = (speed * Math.cos(angle)) / range;
  out.set(dx * horizontal, speed * Math.sin(angle), dz * horizontal);
  return true;
}
