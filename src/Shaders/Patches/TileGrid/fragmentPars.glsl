uniform float uTileTime;
uniform vec3 uPulseColor;
uniform vec3 uSolveColor;
uniform vec3 uFlowColor; // steady rune light across the idle floor
uniform sampler2D uTileSurface; // b rune mask
uniform vec2 uBeaconCell; // the tile the walk begins on
uniform float uBeacon;
uniform vec3 uBeaconColor;
uniform vec3 uShaftSpots[SHAFT_SPOTS]; // hall-local xz and radius where each beam lands
uniform vec3 uShaftColor;
varying vec2 vTileHall;
varying vec3 vTileGlow;
varying vec2 vTileInfo;
varying vec2 vTileCell;
varying vec2 vTileUv;
varying float vTileTop;
varying float vTileFail;
varying float vTileSolve;
vec3 tileGlowOut = vec3(0.0);
