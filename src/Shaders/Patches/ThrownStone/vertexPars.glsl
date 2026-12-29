attribute vec4 aStart; // xyz where it was thrown, w when
attribute vec4 aMotion; // xyz velocity, w life
attribute vec4 aShape; // xyz size, w the height it comes to rest at
attribute vec4 aForce; // xyz spin, w first angle
attribute vec4 aTint;
uniform float uTime;
varying vec3 vStoneTint;
