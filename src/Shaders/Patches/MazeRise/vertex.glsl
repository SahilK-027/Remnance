float share = uMode < 0.5 ? sinkShare(uSinkClock, aNear) : riseShare(uRiseClock, aNear);
float gone = uMode < 0.5 ? sinkEase(share) : 1.0 - riseEase(share);
if (aNear < 0.0) {
  gone = 0.0;
  share = 1.0;
}
if (uMode < 0.5 && uFinish > 0.5 && aNear >= 0.0) gone = share * share * (3.0 - 2.0 * share);
transformed.y -= gone * (uFinish > 0.5 ? min(aTop, MAZE_DEPTH) : MAZE_DEPTH);
vStir = uMode < 0.5
  ? smoothstep(-0.12, 0.1, uSinkClock - (1.0 - aNear) * MAZE_SINK_SPREAD)
  : exp(-max(uRiseClock - aNear * MAZE_RISE_SPREAD - MAZE_RISE_TIME * 0.8, 0.0) * 2.4);
if (uFinish > 0.5) vStir *= mix(1.0, 0.16, smoothstep(0.75, 1.0, share));
if (aNear < 0.0) vStir = 0.0;
vStone = (instanceMatrix * vec4(transformed, 1.0)).xyz;
