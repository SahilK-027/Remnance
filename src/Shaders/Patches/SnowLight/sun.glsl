#if UNROLLED_LOOP_INDEX == 0
  snowSun = directLight.color.g / max(directionalLight.color.g, 0.0001);
  snowSunDirection = directLight.direction * mat3(viewMatrix);
  #ifdef SNOW_ON_GRASS
    snowFacing = dot(viewMatrix[1].xyz, directLight.direction);
  #else
    snowFacing = dot(geometryNormal, directLight.direction);
  #endif
#endif
