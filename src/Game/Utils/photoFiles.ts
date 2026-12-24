import type { AlbumPhoto } from '../../Types/photo';

const LINK_LIFE = 60_000; // ms, long enough for the browser to start the download

type PictureOf = (id: number) => Promise<Blob | null>;

export async function savePhotos(
  photos: readonly AlbumPhoto[],
  pictureOf: PictureOf,
): Promise<void> {
  const [first] = photos;
  if (!first) return;
  if (photos.length === 1) {
    const picture = await pictureOf(first.id);
    if (!picture) throw new Error('The photo has no picture');
    saveFile(picture, `${photoName(first.takenAt)}.jpg`);
    return;
  }
  const { zipSync } = await import('three/addons/libs/fflate.module.js');
  const files: Record<string, Uint8Array> = {};
  for (const { id, takenAt } of photos) {
    const picture = await pictureOf(id);
    if (!picture) throw new Error('A photo has no picture');
    files[freeName(photoName(takenAt), files)] = new Uint8Array(
      await picture.arrayBuffer(),
    );
  }
  const zipped = new Uint8Array(zipSync(files, { level: 0 }));
  saveFile(
    new Blob([zipped], { type: 'application/zip' }),
    `remnance-photos-${dayOf(new Date())}.zip`,
  );
}

function saveFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, LINK_LIFE);
}

function freeName(
  name: string,
  taken: Readonly<Record<string, unknown>>,
): string {
  let file = `${name}.jpg`;
  for (let copy = 2; file in taken; copy++)
    file = `${name}-${String(copy)}.jpg`;
  return file;
}

function photoName(takenAt: number): string {
  const date = new Date(takenAt);
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()];
  return `remnance-${dayOf(date)}-${time.map(two).join('')}`;
}

function dayOf(date: Date): string {
  return [
    date.getFullYear(),
    two(date.getMonth() + 1),
    two(date.getDate()),
  ].join('-');
}

function two(value: number): string {
  return String(value).padStart(2, '0');
}
