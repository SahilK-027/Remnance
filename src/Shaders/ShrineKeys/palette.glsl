#define PALETTE_PARTS 6
#define DEEP 0
#define BODY 1
#define TIP 2
#define PALE 3
#define GLOW 4
#define SHADE 5

uniform vec3 uPalette[REGIONS * PALETTE_PARTS]; // linear, parts in the order KeyCrystals writes them

vec3 palette(int region, int part) {
  return uPalette[region * PALETTE_PARTS + part];
}
