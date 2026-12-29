import { WOLVES } from '../../../Config/wolves';
import type { Wolf, WolfPack } from '../../../Types/wolves';

export default class WolfDens {
  private readonly packs: readonly WolfPack[];

  public constructor(packs: readonly WolfPack[]) {
    this.packs = packs;
  }

  public static createPacks(firstIndex: number): WolfPack[] {
    return WOLVES.wild.dens.map(({ region, x, z }, i) => ({
      index: firstIndex + i,
      region,
      homeX: x,
      homeZ: z,
      isGuard: false,
      isSentry: false,
      isDen: true,
      members: [],
      isHunting: false,
      startCount: 0,
      attacker: null,
      attackGap: 0,
      isBroken: false,
      kiroAttacker: null,
      leader: null,
      voiceTime: 0,
    }));
  }

  public packOf({ pack, mate }: Wolf): WolfPack | null {
    const den = WOLVES.wild.dens.findIndex(({ from }) =>
      from.some((one) => one.pack === pack.index && one.mate === mate),
    );
    return this.packs[den] ?? null;
  }

  public move(wolf: Wolf, den: WolfPack): void {
    const { members } = wolf.pack;
    members.splice(members.indexOf(wolf), 1);
    const [x = 0, z = 0] = WOLVES.wild.denSpots[den.members.length] ?? [];
    wolf.pack = den;
    wolf.mate = den.members.length;
    wolf.region = den.region;
    wolf.homeX = den.homeX + x;
    wolf.homeZ = den.homeZ + z;
    wolf.isHomeReady = false;
    den.members.push(wolf);
  }
}
