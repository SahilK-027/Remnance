uniform sampler2D uShoreMap; // ba slope of the mounds along x and z, 0.5 is level
uniform vec2 uMoundReach; // where mounds start to fade from sight and where they are gone
uniform float uMoundStrength;
varying vec2 vMound;
#if !defined(SNOW_ON_COVER) && !defined(SNOW_ON_GRASS)
  uniform float uTerrainSize; // the other two surfaces have it already
#endif
