import type { PhotoRecord, StoredPhoto } from '../../Types/photo';

export default class PhotoStore {
  private static readonly NAME = 'remnance-photos';
  private static readonly VERSION = 1;
  private static readonly RECORDS = 'records';
  private static readonly PICTURES = 'pictures';

  private database: Promise<IDBDatabase> | null; // null until first used

  public constructor() {
    this.database = null;
  }

  public async list(): Promise<StoredPhoto[]> {
    const store = await this.read(PhotoStore.RECORDS);
    const records: unknown[] = await PhotoStore.result(store.getAll());
    return records.filter((record) => PhotoStore.isPhoto(record));
  }

  public async picture(id: number): Promise<Blob | null> {
    const store = await this.read(PhotoStore.PICTURES);
    const picture: unknown = await PhotoStore.result(store.get(id));
    return picture instanceof Blob ? picture : null;
  }

  public async add(record: PhotoRecord, picture: Blob): Promise<StoredPhoto> {
    const change = await this.change();
    const done = PhotoStore.finished(change);
    const id = await PhotoStore.result(
      change.objectStore(PhotoStore.RECORDS).add(record),
    );
    if (typeof id !== 'number') throw new Error('A photo got no number');
    change.objectStore(PhotoStore.PICTURES).add(picture, id);
    await done;
    return { ...record, id };
  }

  public async remove(ids: readonly number[]): Promise<void> {
    const change = await this.change();
    for (const id of ids) {
      change.objectStore(PhotoStore.RECORDS).delete(id);
      change.objectStore(PhotoStore.PICTURES).delete(id);
    }
    await PhotoStore.finished(change);
  }

  public destroy(): void {
    this.database
      ?.then((database) => {
        database.close();
      })
      .catch(() => undefined);
    this.database = null;
  }

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(PhotoStore.NAME, PhotoStore.VERSION);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(PhotoStore.RECORDS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        request.result.createObjectStore(PhotoStore.PICTURES);
      };
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        this.database = null;
        reject(PhotoStore.failure(request.error));
      };
    });
    return this.database;
  }

  private async read(name: string): Promise<IDBObjectStore> {
    const database = await this.open();
    return database.transaction(name, 'readonly').objectStore(name);
  }

  private async change(): Promise<IDBTransaction> {
    const database = await this.open();
    return database.transaction(
      [PhotoStore.RECORDS, PhotoStore.PICTURES],
      'readwrite',
    );
  }

  private static result<Value>(request: IDBRequest<Value>): Promise<Value> {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(PhotoStore.failure(request.error));
      };
    });
  }

  private static finished(transaction: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onabort = () => {
        reject(PhotoStore.failure(transaction.error));
      };
    });
  }

  private static failure(error: DOMException | null): Error {
    return error ?? new Error('The photo storage failed');
  }

  private static isPhoto(value: unknown): value is StoredPhoto {
    if (typeof value !== 'object' || value === null) return false;
    const photo = value as Partial<Record<keyof StoredPhoto, unknown>>;
    return (
      typeof photo.id === 'number' &&
      typeof photo.takenAt === 'number' &&
      typeof photo.place === 'string' &&
      typeof photo.when === 'string' &&
      photo.thumb instanceof Blob
    );
  }
}
