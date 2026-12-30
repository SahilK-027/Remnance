varying vec2 vPaintUv;
varying vec3 vMossWorldPos;
uniform sampler2D uMossPaint; // r how deep inside the moss, g light on it, b brush strokes of the bare stone
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform float uMossIce;
uniform float uIslandRadius;
uniform float uBeachRingWidth;
