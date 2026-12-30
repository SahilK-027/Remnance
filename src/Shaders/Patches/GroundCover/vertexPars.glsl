#include "../../Chunks/burnMap.glsl"
#include "../../Chunks/villageFloors.glsl"

attribute vec2 instanceOffset;
attribute vec4 instanceSeed;
attribute vec3 plant; // part (0 stem, 1 petal, 2 centre), bend 0 root to 1 top, per-plant shade

uniform float uCoverTime;
uniform float uCoverWindSpeed;
uniform float uShow;
uniform vec2 uKind; // x fade radius, y tile size
uniform vec4 uPatch; // x noise 1/m, y threshold low, z high, w stray density
uniform vec3 uZone; // x noise 1/m (0 no zone), y threshold low, z high
uniform vec2 uPatchOffset;
uniform float uColorNoise;
uniform vec3 uFit; // x share of the local grass height, y m added, z shape top height (0 no fit)
uniform float uSway;
uniform float uPush;
uniform float uGrassBaseHeight;

varying vec3 vPlant;
varying float vPick;
