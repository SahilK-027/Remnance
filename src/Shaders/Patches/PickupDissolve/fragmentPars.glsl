varying vec3 vDissolvePosition;
flat varying float vDissolveInstance;
uniform float uDissolveOn;
uniform float uDissolveCut; // world y below which the body is gone
uniform float uDissolveFlash;
uniform float uDissolveInstance; // instance being cut, below 0 cuts every instance
uniform vec3 uDissolveEdge;
uniform vec4 uDissolveShape; // noise scale, ragged, edge width, edge glow

#include ../../Chunks/solidNoise.glsl;
