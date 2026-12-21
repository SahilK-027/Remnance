float along = uv.x;
transformed.z += uWave.x * along * sin(along * uWave.z - uWaveTime * uWave.y);
transformed.y += 0.25 * uWave.x * along * sin(along * uWave.z * 0.6 - uWaveTime * uWave.y * 0.7);
