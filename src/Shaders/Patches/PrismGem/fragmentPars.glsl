uniform float uGemTime;
uniform vec3 uGemSpread; // colour turns per metre along each axis
uniform float uGemFacet; // colour turns between faces that point apart
uniform float uGemSheen; // colour turns as the camera moves round it
uniform float uGemFlow; // colour turns per second, upwards
uniform vec2 uGemEdge; // how grey the painted colour is where a pale edge starts and ends
uniform vec3 uGemRim;
uniform vec3 uGemSlant; // streaks per metre along each axis
uniform float uGemStreakShare; // of the bands that are lit
uniform float uGemStreak;
uniform vec3 uGemGold;
varying vec3 vGemPlace;
varying float vGemFacet;
varying vec3 vGemNormal;
varying vec3 vGemView;
