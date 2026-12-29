#ifdef USE_FOG
varying float vFogDepth;
varying vec3 vFogWorldPosition;

#ifdef FOG_PER_VERTEX
varying vec4 vFogA;
varying vec4 vFogB;
#endif

uniform float fogNear;
uniform float fogFar;
#endif

uniform float uFogAerialDesat; // saturation bled from a surface as extinction grows
uniform float uCanopyAmount; // 0 far from deep woods, eases to 1 near them
uniform sampler2D uCanopyTex; // forest cover: r canopy, b deep forest, a ground height
uniform float uCanopyHalf; // half the width the texture covers
uniform float uCanopyMaxH; // ground height at a = 1
uniform float uCanopyTop; // above ground where the shade has faded out
uniform float uCanopyShade; // floor darkening share under a closed roof
uniform float uCanopyFleck; // brightening inside a sun fleck
uniform float uCanopyDim; // forest light dim, caps flecks at open air brightness
uniform float uCanopyFleckScale;
uniform float uCanopyTime;

#define MAX_POISON_ZONES 4
uniform int uPoisonZoneCount;
uniform vec4 uPoisonZones[MAX_POISON_ZONES]; // xyz centre, w radius in m
uniform float uPoisonZoneStrength[MAX_POISON_ZONES];
uniform vec3 uPoisonTint;

#include ../Chunks/planeNoise.glsl;
