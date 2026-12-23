attribute vec4 aSwim; // stroke angle, stroke size, turn bend, fin beat
attribute vec4 aFin; // x is 0 at the root of a side fin, 1 at its tip
attribute vec3 aBase;
attribute vec3 aPatch;
uniform vec4 uSwim; // waves along the body, tail sway, fin lift, body length
varying vec3 vBase;
varying vec3 vPatch;
