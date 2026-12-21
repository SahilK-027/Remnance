vec2 clothUv = vMapUv;
if (vIsBehind > 0.5 && abs(clothUv.x - uPlate.x) < uPlate.y)
  clothUv.x = 2.0 * uPlate.x - clothUv.x;
diffuseColor *= textureGrad(map, clothUv, dFdx(vMapUv), dFdy(vMapUv));
