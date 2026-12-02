# Turning

Animals turn their bodies with shared helpers in `Game/Sim/Movement/turning.ts`, so a heading change arcs instead of snapping. Each animal keeps a `TurnState` (yaw, turn speed, smoothed heading) and its own `TurnConfig` values.

## Concepts used

- **Heading smoothing**: the wanted heading is eased as a direction vector, not an angle, so it never spins the long way round.
- **Accelerated turning**: the body has a turn speed that must build up and ease off.
- **Capped turning**: small animals turn straight toward the heading at a top speed.
- **Turn bend**: the spine, neck, head and tail bend into a turn and the head turns toward what the animal watches.

## 1. Heading smoothing

`smoothHeading` moves a unit vector toward the wanted heading by `1 - exp(-delta / headingSmooth)` each frame, which is the same share at any frame rate. It returns the vector's angle. Steering picks that jump between neighbouring headings blend into one steady heading instead of a twitch. Passing `exact` sets the vector straight to the wanted heading, for moves that must keep their aim, such as a lunge. The first call always sets it.

## 2. Accelerated turning

`turnToward` measures how far the body is off the goal heading, the short way round. The turn speed it wants is that angle times `turnGain`, capped at `turnRate` times a scale the caller passes, so it slows as it lines up and never overshoots. The actual turn speed moves toward the wanted one by at most `turnAccel` times delta per frame. The body leans into a turn and arcs out of it, and a reversal at speed is a wide U-turn.

`accelerateTurn` is the speed step alone, for an animal that does something else while standing, such as letting its turn speed die away instead of turning on the spot.

## 3. Capped turning

`capTurn` moves the yaw toward the goal by the short way round, at most the given step. Rabbits and beach critters use it with their turn rate times delta.

## 4. Turn bend

`Entities/Animals/TurnBend.ts` bends bones after the mixer has posed them. Each frame it takes the body's turn speed from the change in yaw, eases it by `ease`, and scales it to 0 to 1 against `fullRate`. Each bone in the config has a `turn`, the rad it yaws at the full rate, and a `look`, its share of the head look. Front bones bend into the turn and the pelvis and tail swing out of it, so the body curves like a bow. The look is eased by `lookEase` and capped at `maxLook`. Bones yaw round the model's up axis taken in each bone's posed frame, so the bend stays level whatever the clip does. A yaw jump over 0.6 rad in one update is a teleport and adds no bend. It runs only on frames the mixer updated. A bone a clip has no track for still holds last frame's bend, so the bend is taken back off before the new one goes on; bends never stack. The caller can pass a turn share of 0 while a turn clip already bends the body.
