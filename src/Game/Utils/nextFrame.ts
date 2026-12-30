const LONGEST_MS = 100; // a covered window gets about one frame a second, so the wait gives up on it

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      resolve();
    };
    const timer = window.setTimeout(done, LONGEST_MS);
    const frame = requestAnimationFrame(done);
  });
}
