vShallowTint *= mix(uWeedBase, uWeedTip, pow(aBend, uWeedGradient));
float weedPhase = shallowOrigin.x * 1.7 + shallowOrigin.y * 1.3;
float weedBend = aBend * aBend;
float weedClock = uWeedTime * uWeedSway.y;
transformed.x += sin(weedClock + weedPhase + aBend * 2.6) * uWeedSway.x * weedBend;
transformed.z += cos(weedClock * 0.83 + weedPhase * 1.3 + aBend * 2.1) * uWeedSway.x * 0.7 * weedBend;
