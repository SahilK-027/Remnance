bool isBark = vMapUv.y > BARK_FROM;
if (isBark) {
  diffuseColor.rgb = mix(texture2D(uBarkFrom, vMapUv).rgb, texture2D(uBarkTo, vMapUv).rgb, uSeasonBlend);
} else {
  diffuseColor *= mix(texture2D(uSeasonFrom, vMapUv), texture2D(uSeasonTo, vMapUv), uSeasonBlend);
}
