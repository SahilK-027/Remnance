#include <worldpos_vertex>
vec4 poisonLocal = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  poisonLocal = instanceMatrix * poisonLocal;
#endif
vPoisonPosition = (modelMatrix * poisonLocal).xyz;
vPoisonEdge = poisonEdge;
