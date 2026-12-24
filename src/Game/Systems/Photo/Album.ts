import { PHOTO } from '../../../Config/photo';
import type {
  AlbumEvents,
  AlbumPhoto,
  PhotoRecord,
  StoredPhoto,
} from '../../../Types/photo';
import EventEmitter from '../../Core/EventEmitter';
import PhotoStore from '../../Save/PhotoStore';

export default class Album {
  private readonly store: PhotoStore;
  private entries: AlbumPhoto[]; // newest first
  private isDestroyed: boolean;

  public readonly events: EventEmitter<AlbumEvents>;

  public constructor() {
    this.store = new PhotoStore();
    this.entries = [];
    this.isDestroyed = false;
    this.events = new EventEmitter();
  }

  public get photos(): readonly AlbumPhoto[] {
    return this.entries;
  }

  public get isFull(): boolean {
    return this.entries.length >= PHOTO.albumLimit;
  }

  public async load(): Promise<void> {
    const stored = await this.store.list();
    if (this.isDestroyed) return;
    const known = new Set(this.entries.map((photo) => photo.id));
    const loaded = stored
      .filter((photo) => !known.has(photo.id))
      .map((photo) => Album.entry(photo));
    this.entries = [...this.entries, ...loaded].sort((a, b) => b.id - a.id);
    this.events.emit('changed');
  }

  public async add(record: PhotoRecord, picture: Blob): Promise<AlbumPhoto> {
    const photo = Album.entry(await this.store.add(record, picture));
    this.entries = [photo, ...this.entries];
    this.events.emit('changed');
    return photo;
  }

  public picture(id: number): Promise<Blob | null> {
    return this.store.picture(id);
  }

  public async remove(ids: readonly number[]): Promise<void> {
    await this.store.remove(ids);
    const removed = this.entries.filter(({ id }) => ids.includes(id));
    if (removed.length === 0) return;
    this.entries = this.entries.filter(({ id }) => !ids.includes(id));
    this.events.emit('changed');
    for (const { thumbUrl } of removed) URL.revokeObjectURL(thumbUrl);
  }

  public destroy(): void {
    this.isDestroyed = true;
    for (const photo of this.entries) URL.revokeObjectURL(photo.thumbUrl);
    this.entries = [];
    this.store.destroy();
    this.events.destroy();
  }

  private static entry({ thumb, words, ...photo }: StoredPhoto): AlbumPhoto {
    return {
      ...photo,
      words: words ?? '',
      thumbUrl: URL.createObjectURL(thumb),
    };
  }
}
