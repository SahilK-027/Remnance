varying vec2 vPoolUv;
uniform float uGrow; // 0..1 spread
uniform float uDry; // 0 wet, 1 set
uniform float uAlpha;
uniform float uSeed;
uniform float uTime;
uniform float uFlowProgress; // 0..1 rivulet creep
uniform float uPad; // quad size over pool size
uniform vec3 uFlow; // xy downhill direction in quad space, z slope 0..1
uniform vec3 uFlowShape; // stretch, fingers, wobble
float poolDepthLit = 0.0;

#include ../../Chunks/planeNoise.glsl;
