attribute vec4 aStart; // xyz where it was thrown, w when
attribute vec4 aMotion; // xyz velocity, w life
attribute vec4 aShape; // x size, y angle, z spin, w which clod of the texture
attribute vec4 aForce; // x fall, y drag, z stretch along the speed, w growth over its life
attribute vec4 aTint;
uniform float uTime;
varying vec2 vPuffUv;
varying float vPuffAge;
varying vec4 vPuffTint;
