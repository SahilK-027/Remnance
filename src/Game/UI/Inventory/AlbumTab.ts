import { INVENTORY_MENU } from '../../../Config/inventoryMenu';
import { PHOTO } from '../../../Config/photo';
import type { AlbumPhoto } from '../../../Types/photo';
import type Album from '../../Systems/Photo/Album';
import { photoDate } from '../../Utils/photoStamp';
import type MenuParts from './MenuParts';

export default class AlbumTab {
  private readonly parts: MenuParts;
  private readonly album: Album;
  private readonly picture: HTMLImageElement; // the open photo, kept so a redraw does not load it again
  private readonly large: HTMLElement;
  private shown: AlbumPhoto | null;
  private pictureUrl: string | null;
  private askingDelete: number | null; // photo waiting for a yes

  public constructor(parts: MenuParts, album: Album) {
    this.parts = parts;
    this.album = album;
    this.picture = AlbumTab.image(parts.clone('album-picture'));
    this.large = parts.find(parts.root, '.album-large');
    this.shown = null;
    this.pictureUrl = null;
    this.askingDelete = null;
  }

  public get isLarge(): boolean {
    return this.large.classList.contains('open');
  }

  public count(): number {
    return this.album.photos.length;
  }

  public render(selected: number): void {
    const { parts, album } = this;
    const { photos } = album;
    parts.setTotal('Photos', photos.length, PHOTO.albumLimit);
    parts.list.className = 'inventory-list album-grid';
    parts.list.replaceChildren(
      ...photos.map((photo, index) => this.tile(photo, index === selected)),
    );
    const photo = photos[selected];
    if (!photo) {
      this.close();
      parts.setHead(INVENTORY_MENU.emptyAlbum.title, []);
      const note = parts.clone('album-empty');
      parts.text(note, 'p', INVENTORY_MENU.emptyAlbum.text);
      parts.detail.replaceChildren(note);
      return;
    }
    if (photo.id !== this.shown?.id) this.show(photo);
    const date = photoDate(photo.takenAt);
    parts.setHead(
      photo.words || photo.place,
      photo.words
        ? [`${photo.place} · ${date}`, photo.when]
        : [date, photo.when],
    );
    parts.detail.replaceChildren(this.picture, this.actions(photo));
  }

  public toggleLarge(): void {
    if (!this.shown) return;
    const isOpen = this.large.classList.toggle('open');
    this.large.replaceChildren(
      ...(isOpen ? [this.picture.cloneNode(true)] : []),
    );
  }

  public click(target: Element): boolean {
    if (target.closest('.album-large, .album-picture')) {
      this.toggleLarge();
      return true;
    }
    const photo = this.shown;
    const action = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!photo || !action) return false;
    switch (action) {
      case 'photo-save':
        this.download(photo);
        return true;
      case 'photo-ask':
        this.askingDelete = photo.id;
        return true;
      case 'photo-keep':
        this.askingDelete = null;
        return true;
      case 'photo-delete':
        this.askingDelete = null;
        this.album.remove(photo.id).catch(console.error);
        return true;
      default:
        return false;
    }
  }

  public close(): void {
    this.large.classList.remove('open');
    this.large.replaceChildren();
    this.askingDelete = null;
    this.shown = null;
    this.picture.removeAttribute('src');
    this.dropPicture();
  }

  public destroy(): void {
    this.close();
  }

  private tile(photo: AlbumPhoto, isSelected: boolean): HTMLElement {
    const tile = this.parts.clone('album-tile');
    tile.dataset.index = String(this.album.photos.indexOf(photo));
    tile.classList.toggle('selected', isSelected);
    AlbumTab.image(tile).src = photo.thumbUrl;
    return tile;
  }

  private show(photo: AlbumPhoto): void {
    this.close();
    this.shown = photo;
    this.picture.src = photo.thumbUrl;
    this.album
      .picture(photo.id)
      .then((picture) => {
        if (!picture || this.shown !== photo) return;
        this.pictureUrl = URL.createObjectURL(picture);
        this.picture.src = this.pictureUrl;
      })
      .catch(console.error);
  }

  private actions(photo: AlbumPhoto): HTMLElement {
    const { parts } = this;
    const row = parts.clone('album-actions');
    if (this.askingDelete === photo.id) {
      const ask = parts.clone('album-ask');
      ask.textContent = 'Delete this photo?';
      row.append(
        ask,
        parts.button('Delete', 'photo-delete', null),
        parts.button('Cancel', 'photo-keep', null, false, true),
      );
      return row;
    }
    row.append(
      parts.button('Download', 'photo-save', null),
      parts.button('Delete', 'photo-ask', null, false, true),
    );
    return row;
  }

  private download(photo: AlbumPhoto): void {
    if (!this.pictureUrl) return;
    const link = document.createElement('a');
    link.href = this.pictureUrl;
    link.download = AlbumTab.fileName(photo.takenAt);
    link.click();
  }

  private dropPicture(): void {
    if (this.pictureUrl) URL.revokeObjectURL(this.pictureUrl);
    this.pictureUrl = null;
  }

  private static image(element: HTMLElement): HTMLImageElement {
    const image =
      element instanceof HTMLImageElement
        ? element
        : element.querySelector('img');
    if (!image) throw new Error('InventoryMenu album part has no image');
    return image;
  }

  private static fileName(takenAt: number): string {
    const date = new Date(takenAt);
    const two = (value: number): string => String(value).padStart(2, '0');
    const day = [
      date.getFullYear(),
      two(date.getMonth() + 1),
      two(date.getDate()),
    ];
    const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(
      two,
    );
    return `remnance-${day.join('-')}-${time.join('')}.jpg`;
  }
}
