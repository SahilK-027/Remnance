export const MOBILE_GATE = {
  minScreenSide: 600, // px, a screen shorter than this on its short side is a phone, whatever its pointer
  finePointer: '(any-pointer: fine)', // a mouse or trackpad anywhere lets the device in
  mobileAgent: /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i,
} as const;
