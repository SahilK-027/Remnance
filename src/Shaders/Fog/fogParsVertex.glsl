#ifdef USE_FOG
uniform mat4 uFogViewInverse; // camera matrixWorld, so world position needs no per vertex inverse

varying vec3 vFogWorldPosition;
varying float vFogDepth;

#ifdef FOG_PER_VERTEX
varying vec4 vFogA; // rgb added haze, a extinction
varying vec4 vFogB; // rgb air colour, a air amount
#endif
#endif
