vec3 dropUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
vec3 dropFlat = aDropVelocity - dropForward * dot(aDropVelocity, dropForward);
vec3 dropAxis = length(dropFlat) > 1e-4 ? normalize(dropFlat) : dropUp;
vec3 dropSide = normalize(cross(dropForward, dropAxis));
vec3 transformed = aDropPosition + dropAxis * position.y * aDropShape.y + dropSide * position.x * aDropShape.x;
vDropUv = uv;
vDropShape = aDropShape;
vDropColor = aDropColor;
