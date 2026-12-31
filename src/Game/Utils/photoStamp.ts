import { PHOTO } from '../../Config/photo';
import type {
  PhotoCaption,
  PhotoFrameChoice,
  PhotoLook,
} from '../../Types/photo';

interface StampLine {
  readonly text: string;
  readonly size: number; // of the picture height
  readonly font: string;
}

const DISPLAY = 'Remnant, serif';
const TEXT = '"M PLUS 1p", sans-serif';
const LINE_GAP = 0.017; // of the picture height, clear space between lines
const LIGHT = '#fff6e0';
const DARK = '#3a3029';
const SHADOW = 'rgba(0, 0, 0, 0.8)';

export function paintPhotoStamp(
  context: CanvasRenderingContext2D,
  look: PhotoLook,
  caption: PhotoCaption,
): void {
  const { width, height } = context.canvas;
  const frame = PHOTO.frames.find(({ id }) => id === look.frame);
  if (!frame) return;
  const side = frame.stampSide * height;
  const room = width - side * 2;
  let floor = (1 - stampBottom(frame, width / height)) * height;
  context.save();
  context.textBaseline = 'alphabetic';
  context.fillStyle = frame.isStampDark ? DARK : LIGHT;
  if (!frame.isStampDark) {
    context.shadowColor = SHADOW;
    context.shadowBlur = height * 0.01;
    context.shadowOffsetY = height * 0.002;
  }
  for (const line of stampLines(look, caption).reverse()) {
    const size = line.size * height;
    context.font = `${String(size)}px ${line.font}`;
    const fit = Math.min(1, room / context.measureText(line.text).width);
    context.font = `${String(size * fit)}px ${line.font}`;
    const { actualBoundingBoxAscent, actualBoundingBoxDescent } =
      context.measureText(line.text);
    const baseline = floor - actualBoundingBoxDescent;
    context.fillText(line.text, side, baseline);
    floor = baseline - actualBoundingBoxAscent - height * LINE_GAP;
  }
  context.restore();
}

export function photoDate(takenAt: number): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(
    takenAt,
  );
}

function stampLines(look: PhotoLook, caption: PhotoCaption): StampLine[] {
  if (look.stamp === 'none') return [];
  const date = photoDate(caption.takenAt);
  const words = look.words.trim();
  const hasPlace = look.stamp !== 'date';
  const title = words || (hasPlace ? caption.place : '');
  if (!title) return [{ text: date, size: 0.038, font: DISPLAY }];
  const lines = [
    { text: title, size: 0.048, font: DISPLAY },
    {
      text: words && hasPlace ? `${caption.place}  ◇  ${date}` : date,
      size: 0.024,
      font: DISPLAY,
    },
  ];
  if (look.stamp === 'details')
    lines.push({ text: caption.when, size: 0.02, font: TEXT });
  return lines;
}

function stampBottom(frame: PhotoFrameChoice, aspect: number): number {
  if (frame.id !== 'cinema') return frame.stampBottom;
  const bar = Math.max(0, (1 - aspect / PHOTO.cinemaAspect) / 2);
  return bar >= 0.12 ? frame.stampBottom : bar + frame.stampBottom;
}
