transformed = rotateWing(rotateWing(transformed, flapAngle, uWingHinge), coverAngle, uCoverHinge);
transformed = rotateYaw(transformed, flightYaw) + flightOffset;
