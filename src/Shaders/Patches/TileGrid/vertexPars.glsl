attribute vec3 aTileGlow;
attribute vec2 aTileInfo; // step pulse, wrong-tile mark
attribute vec2 aTileCell;
uniform float uFailTime; // time since a miss, below 0 idle
uniform float uSolveTime; // time since the solve, below 0 idle
uniform vec2 uFailOrigin;
uniform vec2 uFloorLightOrigin; // baked light uv at the hall origin
uniform vec2 uFloorLightScale;
uniform float uMarbleSpan; // marble uv across one tile
varying vec2 vTileHall; // hall-local xz
varying vec3 vTileGlow;
varying vec2 vTileInfo;
varying vec2 vTileCell;
varying vec2 vTileUv;
varying float vTileTop;
varying float vTileFail;
varying float vTileSolve;
