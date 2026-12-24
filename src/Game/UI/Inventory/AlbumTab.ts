import { INVENTORY_MENU } from '../../../Config/inventoryMenu';
import { PHOTO } from '../../../Config/photo';
import type { AlbumPhoto } from '../../../Types/photo';
import type Album from '../../Systems/Photo/Album';
import { savePhotos } from '../../Utils/photoFiles';
import { photoDate } from '../../Utils/photoStamp';
import type MenuParts from './MenuParts';

export default class AlbumTab {
  private readonly parts: MenuParts;
  private readonly album: Album;
  private readonly picture: HTMLImageElement; // the open photo, kept so a redraw does not load it again
  private readonly large: HTMLElement;
  private readonly ticked: Set<number>; // photo ids picked together
  private shown: AlbumPhoto | null;
  private pictureUrl: string | null;
  private isAskingDelete: boolean;
  private isSaving: boolean;

  public constructor(parts: MenuParts, album: Album) {
    this.parts = parts;
    this.album = album;
    this.picture = AlbumTab.image(parts.clone('album-picture'));
    this.large = parts.find(parts.root, '.album-large');
    this.shown = null;
    this.pictureUrl = null;
    this.ticked = new Set();
    this.isAskingDelete = false;
    this.isSaving = false;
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
    const ids = new Set(photos.map(({ id }) => id));
    for (const id of this.ticked) if (!ids.has(id)) this.ticked.delete(id);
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
    parts.detail.replaceChildren(this.picture, this.actions());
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
    const tile = target.closest<HTMLElement>('[data-index]');
    const photo = this.album.photos[Number(tile?.dataset.index)];
    if (photo) {
      if (this.ticked.size === 0 && !target.closest('.album-tick'))
        return false;
      this.toggleTick(photo);
      return true;
    }
    const action = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!this.shown || !action) return false;
    switch (action) {
      case 'photo-save':
        this.download();
        return true;
      case 'photo-all':
        for (const { id } of this.album.photos) this.ticked.add(id);
        return true;
      case 'photo-clear':
        this.ticked.clear();
        return true;
      case 'photo-ask':
        this.isAskingDelete = true;
        return true;
      case 'photo-keep':
        this.isAskingDelete = false;
        return true;
      case 'photo-delete':
        this.isAskingDelete = false;
        this.album
          .remove(this.targets.map(({ id }) => id))
          .catch(console.error);
        return true;
      default:
        return false;
    }
  }

  public key(code: string): boolean {
    if (code === 'KeyX' && this.shown) {
      this.toggleTick(this.shown);
      return true;
    }
    if (code !== 'Escape') return false;
    if (this.isAskingDelete) {
      this.isAskingDelete = false;
      return true;
    }
    if (this.ticked.size === 0) return false;
    this.ticked.clear();
    return true;
  }

  public close(): void {
    this.ticked.clear();
    this.closeShown();
  }

  public destroy(): void {
    this.close();
  }

  private get targets(): readonly AlbumPhoto[] {
    if (this.ticked.size > 0)
      return this.album.photos.filter(({ id }) => this.ticked.has(id));
    return this.shown ? [this.shown] : [];
  }

  private tile(photo: AlbumPhoto, isSelected: boolean): HTMLElement {
    const tile = this.parts.clone('album-tile');
    tile.dataset.index = String(this.album.photos.indexOf(photo));
    tile.classList.toggle('selected', isSelected);
    const isTicked = this.ticked.has(photo.id);
    tile.classList.toggle('ticked', isTicked);
    this.parts
      .find(tile, '.album-tick')
      .setAttribute('aria-pressed', String(isTicked));
    AlbumTab.image(tile).src = photo.thumbUrl;
    return tile;
  }

  private show(photo: AlbumPhoto): void {
    this.closeShown();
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

  private actions(): HTMLElement {
    const { parts, ticked } = this;
    const { length } = this.targets;
    const row = parts.clone('album-actions');
    if (this.isAskingDelete) {
      const what = length === 1 ? 'this photo' : `${String(length)} photos`;
      row.append(
        this.note(`Delete ${what}? This cannot be undone.`),
        parts.button('Delete', 'photo-delete', null),
        parts.button('Cancel', 'photo-keep', null, false, true),
      );
      return row;
    }
    if (ticked.size > 0) {
      const areAllTicked = ticked.size === this.count();
      row.append(
        this.note(`${String(ticked.size)} selected`),
        parts.button('Select all', 'photo-all', null, areAllTicked, true),
        parts.button('Clear', 'photo-clear', null, false, true),
      );
    }
    row.append(
      parts.button('Download', 'photo-save', null),
      parts.button('Delete', 'photo-ask', null, false, true),
    );
    return row;
  }

  private note(text: string): HTMLElement {
    const note = this.parts.clone('album-note');
    note.textContent = text;
    return note;
  }

  private toggleTick(photo: AlbumPhoto): void {
    if (!this.ticked.delete(photo.id)) this.ticked.add(photo.id);
    this.isAskingDelete = false;
  }

  private download(): void {
    if (this.isSaving) return;
    this.isSaving = true;
    savePhotos(this.targets, (id) => this.album.picture(id))
      .catch(console.error)
      .finally(() => {
        this.isSaving = false;
      });
  }

  private closeShown(): void {
    this.large.classList.remove('open');
    this.large.replaceChildren();
    this.isAskingDelete = false;
    this.shown = null;
    this.picture.removeAttribute('src');
    this.dropPicture();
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
}
