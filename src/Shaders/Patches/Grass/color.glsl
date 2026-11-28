#include <color_fragment>

vec3 grassColor = vBladeColor;
grassColor *= mix(vec3(1.0), vec3(1.16, 1.12, 0.78), vTip * vTip * uTipBleach);
grassColor *= 1.06 - 0.16 * smoothstep(0.35, 1.0, vSide);
grassColor = mix(grassColor, vec3(0.92, 0.96, 1.0), vSnow * smoothstep(0.25, 0.9, vTip) * 0.75);
grassColor *= vBladeTint;
grassColor = mix(vPaintColor * uRootDarken, grassColor, smoothstep(0.0, uRootBlend, vTip));
grassColor = mix(grassColor, vPaintColor, vEdge * vEdge * uEdgeBlend);
grassColor = mix(grassColor, vec3(0.74, 0.72, 0.52), vBeachSand * 0.45);
diffuseColor.rgb = grassColor;
