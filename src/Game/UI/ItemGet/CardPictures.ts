export default class CardPictures {
  private readonly pictures: Map<string, HTMLImageElement>; // failed ones are removed so they can be retried

  public constructor() {
    this.pictures = new Map();
  }

  public load(path: string): void {
    if (!path || this.pictures.has(path)) return;
    const picture = new Image();
    this.pictures.set(path, picture);
    picture.addEventListener('error', () => this.pictures.delete(path), {
      once: true,
    });
    picture.src = path;
  }

  public isLoading(path: string): boolean {
    return this.pictures.get(path)?.complete === false;
  }

  public destroy(): void {
    this.pictures.clear();
  }
}
