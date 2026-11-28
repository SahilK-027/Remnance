vec2 centerXZ = wrapToCenter(center);
vec3 centerWorld = vec3(centerXZ.x, 0.0, centerXZ.y);

ivec2 cell = ivec2(bladeCell);
vec4 field0 = texelFetch(uBladeOut0, cell, 0);
float terrainHeight = field0.x;
float discScale = field0.y;
float heightMul = field0.z;
float meadowEffect = field0.w;
bool bladeVisible = discScale >= 0.01;

float discDistance = length(centerWorld.xz - uGrassCenter);

vec4 field1 = vec4(0.0);
vec4 field2 = vec4(0.0);
vec4 field3 = vec4(0.0, 0.0, 1.0, 0.0);
if (bladeVisible) {
  field1 = texelFetch(uBladeOut1, cell, 0);
  field2 = texelFetch(uBladeOut2, cell, 0);
  field3 = texelFetch(uBladeOut3, cell, 0);
}
vBeachSand = field2.y;
float rawMeadow = field2.z;
float drift = field2.w;
vSnow = field1.w;

centerWorld.y = terrainHeight;
vec3 terrainNormal = field3.yzw;

float windMagnitude = 0.0;
mat3 windRotation = mat3(1.0);
float pushMagnitude = 0.0;
vec3 pushAxis = vec3(1.0, 0.0, 0.0);
float pushBend = 0.0;

if (bladeVisible) {
  vec2 wind = field1.xy;
  windMagnitude = length(wind);
  vec3 windDirection = windMagnitude > 0.001 ? normalize(vec3(wind.x, 0.0, wind.y)) : vec3(1, 0, 0);
  vec3 windAxis = cross(windDirection, vec3(0, 1, 0));
  float tipShare = position.y / max(bladeHeight, 1e-4);
  float relativeHeight = field1.z;
  float windBend = min(windMagnitude * tipShare * tipShare * 0.135 * relativeHeight, 1.2);

  vec2 push = calculatePlayerPush(centerWorld);
  pushMagnitude = length(push);
  vec3 pushDirection = pushMagnitude > 0.001 ? normalize(vec3(push.x, 0.0, push.y)) : vec3(1, 0, 0);
  pushAxis = cross(pushDirection, vec3(0, 1, 0));
  pushBend = min(pushMagnitude * tipShare * tipShare * 0.032 * relativeHeight, 1.4);

  if (windMagnitude > 0.001) {
    windRotation = rotateAxis(windAxis, windBend);
    terrainNormal = windRotation * terrainNormal;
  }
}

#include <beginnormal_vertex>
objectNormal = terrainNormal;
