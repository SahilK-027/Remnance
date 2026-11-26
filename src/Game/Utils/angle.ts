const FULL_TURN = Math.PI * 2;

export function shortestAngle(from: number, to: number): number {
  const difference = (to - from) % FULL_TURN;
  if (difference > Math.PI) return difference - FULL_TURN;
  if (difference < -Math.PI) return difference + FULL_TURN;
  return difference;
}

export function lerpAngle(from: number, to: number, amount: number): number {
  return from + shortestAngle(from, to) * amount;
}
