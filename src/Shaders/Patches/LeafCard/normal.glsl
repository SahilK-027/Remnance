#ifdef DOUBLE_SIDED
  normal *= faceDirection;
#endif
vec3 leafUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
normal = normalize(mix(normal, leafUp, 0.6));
vec3 leafFace = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
float leafUnder = smoothstep(0.15, -0.25, dot(leafFace, leafUp));
diffuseColor.rgb *= mix(1.0, 0.6, leafUnder);
