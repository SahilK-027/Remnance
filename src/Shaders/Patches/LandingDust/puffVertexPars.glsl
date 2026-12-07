attribute vec3 aSpawn;
attribute vec3 aVel;
attribute vec4 aTiming; // x birth, y life, z size, w seed
attribute vec4 aShape; // x kind (0 puff, 1 wisp), y start scale, z stretch, w spin
attribute vec3 aColor; // linear ground albedo the puff was kicked from
uniform float uTime;
uniform float uDrag;
uniform float uRise;
varying vec2 vDustUv;
varying float vDustT;
varying float vDustSeed;
varying float vDustKind;
varying vec3 vDustColor;
