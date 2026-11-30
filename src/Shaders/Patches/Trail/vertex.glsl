vec3 transformed = vec3(position);
transformed.y += surfaceHeight;
vTrailWorld = patchWorld;
vTrailLocal = position.xz;
vTrailHeight = transformed.y;
