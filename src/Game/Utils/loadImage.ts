export function loadImage(
  image: HTMLImageElement,
  source: string,
  setWaiting: (isWaiting: boolean) => void,
): void {
  if (!source) {
    image.removeAttribute('src');
    setWaiting(true);
    return;
  }
  image.src = source;
  setWaiting(!image.complete);
  if (image.complete) return;
  const finish = (): void => {
    setWaiting(false);
  };
  image.addEventListener('load', finish, { once: true });
  image.addEventListener('error', finish, { once: true });
}
