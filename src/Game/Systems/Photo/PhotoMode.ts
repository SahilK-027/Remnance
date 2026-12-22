import { PHOTO } from '../../../Config/photo';
import type {
  PhotoCaption,
  PhotoDetail,
  PhotoLens,
  PhotoLook,
  PhotoModeEvents,
  PhotoPreviewName,
  PhotoSetup,
  PhotoSpot,
  PhotoStage,
} from '../../../Types/photo';
import EventEmitter from '../../Core/EventEmitter';
import { paintPhotoStamp } from '../../Utils/photoStamp';
import PhotoCamera from './PhotoCamera';

export default class PhotoMode {
  private static readonly MAX_DELTA = 0.05;

  private readonly stage: PhotoStage;
  private readonly camera: PhotoCamera;
  private isOpenValue: boolean;
  private lookValue: PhotoLook;
  private lastTime: number; // ms, -1 before the first frame
  private settleLeft: number;
  private isLookDue: boolean;
  private previewName: PhotoPreviewName | null;
  private arePreviewsDue: boolean;

  public readonly events: EventEmitter<PhotoModeEvents>;

  public constructor({ stage, ...camera }: PhotoSetup) {
    this.stage = stage;
    this.camera = new PhotoCamera(camera);
    this.isOpenValue = false;
    this.lookValue = PHOTO.look;
    this.lastTime = -1;
    this.settleLeft = 0;
    this.isLookDue = false;
    this.previewName = null;
    this.arePreviewsDue = false;
    this.events = new EventEmitter();
  }

  public get isOpen(): boolean {
    return this.isOpenValue;
  }

  public get look(): PhotoLook {
    return this.lookValue;
  }

  public set look(look: PhotoLook) {
    const { blur, tilt, zoom } = this.lookValue;
    this.lookValue = look;
    if (look.zoom !== zoom || look.tilt !== tilt) this.redraw();
    else if (look.blur !== blur)
      this.settleLeft = Math.max(this.settleLeft, PHOTO.blurSettleTime);
    else this.isLookDue = true;
  }

  public set previews(name: PhotoPreviewName | null) {
    this.previewName = name;
    this.arePreviewsDue = name !== null;
  }

  public get lens(): PhotoLens {
    return this.camera.lens;
  }

  public open(spot: PhotoSpot): void {
    if (this.isOpenValue) return;
    this.isOpenValue = true;
    this.lookValue = PHOTO.look;
    this.lastTime = -1;
    this.camera.open(spot);
    this.redraw();
    this.events.emit('opened');
  }

  public close(): void {
    if (!this.isOpenValue) return;
    this.isOpenValue = false;
    this.camera.close();
    this.events.emit('closed');
  }

  public reset(): void {
    this.camera.reset();
    this.look = PHOTO.look;
    this.redraw();
  }

  public redraw(): void {
    this.settleLeft = PHOTO.settleTime;
  }

  public async shoot(
    caption: PhotoCaption,
  ): Promise<{ picture: Blob; thumb: Blob }> {
    const { stage } = this;
    const { longEdge, quality } = PHOTO.capture;
    const { width, height, dpr } = stage.frame();
    const side = Math.max(width, height);
    const photoDpr = Math.max(
      dpr,
      Math.min(longEdge, stage.maxSize) / Math.max(side, 1),
    );
    const paper = document.createElement('canvas');
    const context = paper.getContext('2d');
    if (!context) throw new Error('The photo needs a 2D canvas');
    try {
      stage.resize(photoDpr);
      this.draw(0, 'full');
      paper.width = stage.canvas.width;
      paper.height = stage.canvas.height;
      context.drawImage(stage.canvas, 0, 0);
    } finally {
      stage.resize(dpr);
      this.draw(0, 'full');
    }
    paintPhotoStamp(context, this.lookValue, caption);
    const picture = await PhotoMode.encode(paper, quality);
    return { picture, thumb: await PhotoMode.shrink(picture) };
  }

  public update(timestamp: number): boolean {
    const passed = this.lastTime < 0 ? 0 : (timestamp - this.lastTime) / 1000;
    if (this.lastTime >= 0 && passed < PHOTO.frameTime) return false;
    this.lastTime = timestamp;
    const delta = Math.min(passed, PhotoMode.MAX_DELTA);
    const { height } = this.stage.frame();
    if (this.camera.update(delta, this.lookValue.zoom, height)) this.redraw();
    if (this.settleLeft > 0) {
      this.settleLeft -= delta;
      const isSettled = this.settleLeft <= 0;
      this.draw(delta, isSettled ? 'full' : 'moving');
      this.arePreviewsDue ||= isSettled && this.previewName !== null;
      return true;
    }
    if (this.arePreviewsDue) this.drawPreviews();
    else if (this.isLookDue) this.drawLook();
    return true;
  }

  public destroy(): void {
    this.events.destroy();
  }

  private draw(delta: number, detail: PhotoDetail): void {
    this.isLookDue = false;
    this.camera.place(this.lookValue);
    this.stage.draw(delta, detail);
  }

  private drawLook(): void {
    this.isLookDue = false;
    this.stage.drawLook();
  }

  private drawPreviews(): void {
    this.arePreviewsDue = false;
    const { previewName: name, stage } = this;
    if (!name) return;
    const { canvas } = stage;
    const { columns } = PHOTO.previews;
    const looks = this.previewLooks(name);
    const rows = Math.ceil(looks.length / columns);
    const width = Math.min(
      PHOTO.previews.width,
      Math.floor(canvas.width / Math.max(columns, rows)),
    );
    const height = Math.floor((width * canvas.height) / canvas.width);
    const layout = { columns, width, height };
    stage.drawSheet(looks, layout);
    this.events.emit('previewed', { ...layout, name, canvas });
    this.drawLook();
  }

  private previewLooks(name: PhotoPreviewName): PhotoLook[] {
    const { amount, size } = PHOTO.previews;
    const plain: PhotoLook = {
      ...this.lookValue,
      effect: 'none',
      frame: 'none',
    };
    switch (name) {
      case 'filter':
        return PHOTO.filters.map(({ id }) => ({
          ...plain,
          filter: id,
          strength: 1,
        }));
      case 'effect':
        return PHOTO.effects.map(({ id }) => ({
          ...plain,
          effect: id,
          amount,
          size,
        }));
      case 'frame':
        return PHOTO.frames.map(({ id }) => ({ ...plain, frame: id }));
    }
  }

  private static encode(
    canvas: HTMLCanvasElement,
    quality: number,
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('The photo could not be encoded'));
        },
        'image/jpeg',
        quality,
      );
    });
  }

  private static async shrink(picture: Blob): Promise<Blob> {
    const { thumbEdge, thumbQuality } = PHOTO.capture;
    const image = await createImageBitmap(picture);
    const scale = thumbEdge / Math.max(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The photo preview needs a 2D canvas');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return PhotoMode.encode(canvas, thumbQuality);
  }
}
