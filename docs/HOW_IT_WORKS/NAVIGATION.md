# Navigation

Ground animals find their way with one shared grid, a path search and a steering step. All three live in `Game/Sim/Navigation/` and use no three.js; `Config/navigation.ts` holds the values. `World` loads the grid as `navGrid`; each animal system makes its own `PathFinder` and `Steering` from it.

## Concepts used

- **Baked grid**: `nav_grid.bin` holds the whole island at 1 m cells, so nothing is built while playing.
- **Region mask**: every query takes the agent's region; a cell of another region reads as blocked.
- **Windowed A\***: the search only covers a box round start and goal, with a node budget.
- **String pulling**: line-of-sight tests cut the cell path down to a few straight legs.
- **Context steering**: 16 headings scored by interest minus danger.

## 1. Grid

The grid is 960 by 960 cells covering ±480 m. Each cell has a walk cost, 0 for blocked, and a region byte.

A cell is blocked when it is past the island edge, below 0.4 m above the water, steeper than 1.05 rise per run, within 2.5 m of a region border, or under a tree trunk, a rock at least 0.25 m tall, or a shrine. Open cells cost 10, plus 40 times the slope squared, capped at 250, so paths take the easy line up a hill.

The region byte carries two flags over the region id (`0x3f`): a beach bit (`0x80`) on the outer sand ring, and a shore bit (`0x40`) on every cell that is blocked for wild wolves but where Inyo can stand: dry ground (above the water level), no steeper than 1.05, clear of obstacles, within 400 m of the centre and over 1 m from another region. That covers the waterline under 0.4 m and the region border band, so Kiro's ground matches hers along rivers that are also borders. With the default mask (`0xff`) a flagged cell never matches a region, so agents stay inland and off the waterline. `companionAllowed` (`0x3f`) lets Kiro follow Inyo onto the sand and along the shore. `regionAt` returns the id without the flags.

The file also holds every obstacle's exact footprint: centre, scale, yaw and 16 radii, one per sector, from the model's vertices below body height. A spatial hash with 5 m buckets finds them. `overlap` returns how deep a body of radius 0.32 m sits inside the nearest footprint, and `canStep` allows a step onto a walkable cell that does not push deeper in, so an agent that starts inside a shape can still back out. A step into a diagonal cell needs both side cells walkable, the same rule as the path search, so no agent slips through a corner into a pocket the search cannot leave. `islandSize` gives the count of the 4-connected walkable patch under a point for the current region mask; the labels for a mask are flood filled once, on first use, and `nearestWalkable` can skip patches under a given size. A wolf's blocked step tries the x and z parts alone, then the step turned 0.35 and 0.7 rad either way, so it slides along a rock's rim instead of halting against it.

A grid built with `isSwimmer` (one copy, shared by Shio and Horo) also opens, wherever no obstacle footprint lies, every cell whose centre is under the water level, at flat cost, and every dry cell blocked only for being steep, up to 2 rise per run, at the highest cost 250. A swimming companion then paths across rivers and ponds and up the banks Inyo climbs, while trunks and rocks stay blocked and paths still prefer gentle ground.

`nearestWalkable` searches square rings out to 6 m for the closest open cell. `grade` is the rise per metre along a heading, from the height field 1.2 m each side.

## 2. Paths

`findPath` first snaps the goal to the nearest open cell within 5 m. When a straight line to it is clear, the path is that one point.

Otherwise A\* runs in a window round start and goal with a 24 cell margin, capped at 200 cells a side. It moves 8 ways, never cuts a corner between two blocked cells, and pays each step its cell's cost. The heuristic is octile distance weighted 1.35, which expands far fewer nodes; the string pulling below straightens what it costs. The open list is a binary heap in typed arrays that are reused between searches, with stamps instead of clearing. After 9000 nodes, or with no route, the path ends at the cell closest to the goal and `reached` is false.

String pulling walks forward from the start: from each anchor it gallops 1, 2, 4, 8 cells ahead to the first cell out of sight, then bisects back to the farthest one in sight. That is a few sight tests per leg instead of one per cell. A sight test samples the line every half cell and fails on a blocked cell or a diagonal squeeze.

## 3. Steering

Between path points, `steer` picks a heading. Each of 16 headings gets probes at 0.8, 1.6 and 2.4 times the look distance, which is 0.45 s of travel and at least 1 m. A blocked probe adds danger 1, 0.75 or 0.45, nearest first; a steep one adds 0.35 times that. Avoid circles add danger when they lie ahead. Out to the first probe the heading is also sampled every 0.5 m, and a blocked sample adds danger 1, so a fast agent never steps over a thin blocked strip. When every heading has danger 1, the step is scored again at the 1 m look, so a long look never boxes an agent in where open ground is near.

The score is interest squared times one minus danger, plus a pull toward the current facing, a small side bias and a 0.07 edge for last call's heading, so near ties don't twitch. When the best heading is open and close to the goal, the exact goal heading is used, so open ground has no 22.5° zig-zag. When boxed in, the agent switches which side it slips round, at most once every 60 calls. `clear` reports how open the chosen way is.
