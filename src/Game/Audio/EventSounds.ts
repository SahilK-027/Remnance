import { DEER_CALLS, PLAYER_SOUNDS } from '../../Config/audio';
import { DEER_ROLE } from '../../Config/deer';
import { WATER } from '../../Config/water';
import type { AchievementsEvents } from '../../Types/achievements';
import type { ArcheryEvents, LandingSurface } from '../../Types/archery';
import type {
  SoundHandle,
  SoundName,
  SoundPlayer,
  SoundPosition,
} from '../../Types/audio';
import type { BatsEvents } from '../../Types/bats';
import type { CritterEvents } from '../../Types/beachCritters';
import type { BeesEvents } from '../../Types/bees';
import type { BoatEvents } from '../../Types/boat';
import type { BonesEvents } from '../../Types/bones';
import type { CelestialEvents } from '../../Types/celestial';
import type { ChestsEvents } from '../../Types/chests';
import type { DeerEvents } from '../../Types/deer';
import type { DuckEvents } from '../../Types/ducks';
import type { EaglesEvents } from '../../Types/eagle';
import type { ForageEvents } from '../../Types/forage';
import type { HeronEvents } from '../../Types/herons';
import type { HurdleTrialEvents } from '../../Types/hurdleTrial';
import type { InventoryMenuEvents } from '../../Types/inventory';
import type { ProgressPanelEvents } from '../../Types/journey';
import type { KiroEvents } from '../../Types/kiro';
import type { KoiEvents } from '../../Types/koi';
import type { LoadoutEvents } from '../../Types/loadout';
import type { MainMapEvents } from '../../Types/mainMap';
import type { MaviEvents, RevaEvents } from '../../Types/pets';
import type { PhotoSounds } from '../../Types/photo';
import type { RabbitEvents } from '../../Types/rabbits';
import type { RegionUnlockEvents } from '../../Types/regions';
import type {
  RememberedPathEvents,
  TileGridEvents,
} from '../../Types/rememberedPath';
import type { RingTrialEvents } from '../../Types/ringTrial';
import type { ScopeEvents } from '../../Types/scope';
import type { ShioEvents } from '../../Types/shio';
import type { ShrineKeysEvents } from '../../Types/shrineKeys';
import type {
  ShrineTravelEvents,
  ShrineTrialEvents,
} from '../../Types/shrines';
import type { SpringPadsEvents } from '../../Types/springPads';
import type { SwitcherEvents } from '../../Types/switcher';
import type { SwordEvents } from '../../Types/sword';
import type { ToolWheelEvents } from '../../Types/toolWheel';
import type { TravelEvents } from '../../Types/travel';
import type { VillagesEvents } from '../../Types/villages';
import type { LightningEvents } from '../../Types/weather';
import type { WolvesEvents } from '../../Types/wolves';
import type EventEmitter from '../Core/EventEmitter';
import { rollRange } from '../Utils/random';

export default class EventSounds {
  private static readonly CLOSE_THUNDER = 70; // nearer strikes crack instead of rumble
  private static readonly RING_SCALE = [0, 2, 4, 7, 9]; // semitones, pentatonic, so the rings climb a tune
  private static readonly RING_BASE = 12; // semitones the first ring sits below the recording
  private static readonly FAIL_NOTE = -17; // semitones, a low note when the hurdle run fails
  private static readonly THUNDER_DELAY_MAX = 6;
  private static readonly QUACK_GAP = { min: 0.36, range: 0.12 };
  private static readonly QUACK_DROP = 0.03; // each quack of a call is this much lower than the one before
  private static readonly MILL_PITCH = 0.62; // the floorboard creak, slowed to a heavy beam
  private static readonly EAGLE_BEAK = 0.38; // into its call clip, where the beak opens

  private static readonly LANDINGS: Readonly<
    Record<LandingSurface, SoundName>
  > = { ground: 'hit_dirt', wood: 'hit_wood', stone: 'hit_rock' };

  private readonly sound: SoundPlayer;
  private shots: number;
  private boil: SoundHandle | null;
  private readonly inyo: () => SoundPosition | undefined;

  public constructor(
    sound: SoundPlayer,
    inyo: () => SoundPosition | undefined,
  ) {
    this.sound = sound;
    this.inyo = inyo;
    this.shots = 0;
    this.boil = null;
  }

  public archery(events: EventEmitter<ArcheryEvents>): void {
    const { sound } = this;
    events.on('fired', () => {
      sound.play('bow_release');
      this.shots++;
      if (this.shots % PLAYER_SOUNDS.attackVoiceEvery === 1) {
        sound.play('inyo_attack', { position: this.inyo(), volume: 0.8 });
      }
    });
    events.on('kindChanged', () => {
      sound.play('quiver', { volume: 0.7 });
    });
    events.on('impact', ({ point, surface }) => {
      if (point.y < WATER.level)
        sound.play('hit_water', { position: point, volume: 0.5 });
      else sound.play(EventSounds.LANDINGS[surface], { position: point });
    });
    events.on('deflected', ({ point }) => {
      sound.play('hit_rock', { position: point, pitch: 1.4 });
    });
    events.on('bled', ({ point }) => {
      sound.play('hit_flesh', { position: point });
    });
    events.on('brushed', ({ point }) => {
      sound.play('bush_rustle', { position: point });
    });
    events.on('burst', ({ point, kind }) => {
      sound.play(`${kind}_hit`, { position: point });
    });
  }

  public handWeapon(events: EventEmitter<SwordEvents>): void {
    const play = (name: SoundName): void => {
      this.sound.play(name);
    };
    events.on('drawn', play);
    events.on('swung', ({ sound }) => {
      play(sound);
    });
  }

  public animals(sources: {
    readonly rabbits: EventEmitter<RabbitEvents> | null;
    readonly deer: EventEmitter<DeerEvents> | null;
    readonly critters: EventEmitter<CritterEvents> | null;
    readonly koi: EventEmitter<KoiEvents> | null;
    readonly bees: EventEmitter<BeesEvents> | null;
    readonly wolves: EventEmitter<WolvesEvents> | null;
    readonly herons: EventEmitter<HeronEvents> | null;
    readonly ducks: EventEmitter<DuckEvents> | null;
  }): void {
    const { sound } = this;
    sources.rabbits?.on('fled', (at) => {
      sound.play('rabbit_rustle', { position: at });
    });
    sources.rabbits?.on('hit', (at) => {
      sound.play('rabbit_squeal', { position: at });
    });
    const pluck = (): void => {
      sound.play('pluck', { position: this.inyo() });
    };
    sources.rabbits?.on('caught', pluck);
    sources.deer?.on('caught', pluck);
    sources.deer?.on('called', ({ at, role, mood }) => {
      const { volume, pitch } = DEER_CALLS[mood];
      const isStag = role === DEER_ROLE.stag;
      sound.play(isStag ? 'stag_call' : 'doe_call', {
        position: at,
        volume,
        pitch,
      });
    });
    sources.deer?.on('stepped', (at) => {
      sound.play('deer_hoof', { position: at, pitch: 1.12 });
    });
    sources.critters?.on('caught', pluck);
    sources.critters?.on('scuttled', (at) => {
      sound.play('crab_scuttle', { position: at });
    });
    sources.koi?.on('caught', pluck);
    sources.koi?.on('leapt', (at) => {
      sound.play('footstep_water', { position: at });
    });
    sources.koi?.on('splashed', (at) => {
      sound.play('hit_water', { position: at, volume: 0.6 });
    });
    sources.herons?.on('caught', pluck);
    sources.herons?.on('called', (at) => {
      sound.play('heron_call', { position: at });
    });
    sources.herons?.on('tookOff', (at) => {
      sound.play('heron_takeoff', { position: at });
    });
    sources.herons?.on('landed', (at) => {
      sound.play('heron_flap', { position: at });
    });
    sources.herons?.on('shot', (at) => {
      sound.play('heron_death', { position: at });
    });
    sources.herons?.on('fellIn', (at) => {
      sound.play('hit_water', { position: at });
    });
    sources.ducks?.on('caught', pluck);
    sources.ducks?.on('called', (at) => {
      this.quack(at);
    });
    sources.ducks?.on('alarmed', (at) => {
      sound.play('duck_quack', {
        position: at,
        volume: 0.75 + Math.random() * 0.4,
        pitch: 1.02 + Math.random() * 0.14,
      });
    });
    sources.ducks?.on('beat', (at) => {
      sound.play('duck_flap', { position: at });
    });
    sources.ducks?.on('shot', (at) => {
      sound.play('duck_quack', { position: at, volume: 1.2, pitch: 1.15 });
    });
    sources.ducks?.on('tookOff', (at) => {
      sound.play('heron_takeoff', { position: at, volume: 0.7, pitch: 1.35 });
    });
    sources.ducks?.on('landed', (at) => {
      sound.play('footstep_water', { position: at, delay: 0.75 });
    });
    sources.ducks?.on('flapped', (at) => {
      sound.play('heron_flap', {
        position: at,
        volume: 0.7,
        pitch: 1.4,
        delay: 0.5,
      });
    });
    sources.ducks?.on('fellIn', (at) => {
      sound.play('hit_water', { position: at, volume: 0.8 });
    });
    sources.wolves?.on('meatPicked', pluck);
    sources.bees?.on('honeyPicked', pluck);
    sources.bees?.on('hiveLanded', (point) => {
      sound.play('fruit_land', { position: point, volume: 1.4, pitch: 0.75 });
    });
    sources.bees?.on('sting', () => {
      sound.play('bee_swarm', { position: this.inyo(), volume: 0.6 });
    });
    sources.wolves?.on('bit', () => {
      sound.play('bite_crunch', { position: this.inyo() });
    });
  }

  public pets(sources: {
    readonly kiro: EventEmitter<KiroEvents> | null;
    readonly loadout: EventEmitter<LoadoutEvents> | null;
  }): void {
    const { sound } = this;
    sources.kiro?.on('tamed', () => {
      sound.play('sting_discovery', { volume: 0.7 });
    });
    sources.kiro?.on('fed', () => {
      sound.play('bite_crunch', { position: this.inyo(), pitch: 1.1 });
    });
    sources.kiro?.on('spooked', (at) => {
      sound.play('wolf_yelp', { position: at, volume: 0.8 });
    });
    sources.loadout?.on('joined', () => {
      sound.play('sting_discovery', { volume: 0.7 });
    });
  }

  public mavi(events: EventEmitter<MaviEvents>): void {
    const { sound } = this;
    events.on('foodSpotted', () => {
      sound.play('macaw', { position: this.inyo(), volume: 0.8 });
    });
  }

  public shio(events: EventEmitter<ShioEvents>): void {
    events.on('spooked', (at) => {
      this.sound.play('otter_chirp', { position: at, pitch: 1.2 });
    });
  }

  public reva(events: EventEmitter<RevaEvents>): void {
    const { sound } = this;
    events.on('dove', () => {
      sound.play('wing_flaps', { position: this.inyo() });
      sound.play('whoosh', { position: this.inyo(), pitch: 0.8, volume: 0.6 });
    });
    events.on('struck', () => {
      sound.play('bat_screech', { position: this.inyo() });
    });
  }

  public eagles(events: EventEmitter<EaglesEvents>): void {
    events.on('called', (at) => {
      this.sound.play('eagle_call', {
        position: at,
        delay: EventSounds.EAGLE_BEAK,
      });
    });
  }

  public items(sources: {
    readonly forage: EventEmitter<ForageEvents> | null;
    readonly chests: EventEmitter<ChestsEvents> | null;
    readonly keys: EventEmitter<ShrineKeysEvents> | null;
    readonly bones: EventEmitter<BonesEvents> | null;
    readonly boat: EventEmitter<BoatEvents> | null;
  }): void {
    const { sound } = this;
    sources.forage?.on('picked', () => {
      sound.play('pluck', { position: this.inyo() });
    });
    sources.forage?.on('goldcapPicked', () => {
      sound.play('pluck', { position: this.inyo() });
    });
    sources.forage?.on('shaken', (point) => {
      sound.play('bush_rustle', { position: point });
    });
    sources.forage?.on('landed', ({ item, point }) => {
      const name = item === 'coconut' ? 'coconut_land' : 'fruit_land';
      sound.play(name, { position: point });
    });
    sources.forage?.on('splashed', (point) => {
      sound.play('splash_big', { position: point, volume: 0.5, pitch: 1.3 });
    });
    sources.chests?.on('opening', ({ x, z }) => {
      const y = this.inyo()?.y ?? 0;
      sound.play('chest_open', { position: { x, y, z } });
    });
    sources.keys?.on('collected', () => {
      sound.play('tile_chime', { pitch: 1.5 });
    });
    sources.bones?.on('visit', (spot) => {
      sound.play('creak', { position: spot, volume: 0.5 });
    });
    sources.boat?.on('boarded', () => {
      sound.play('creak', { position: this.inyo() });
    });
    sources.boat?.on('leverMoved', () => {
      sound.play('boat_lever', { position: this.inyo() });
    });
  }

  public world(sources: {
    readonly bloodMoon: EventEmitter<CelestialEvents>;
    readonly aurora: EventEmitter<CelestialEvents>;
    readonly achievements: EventEmitter<AchievementsEvents>;
    readonly travel: EventEmitter<TravelEvents>;
  }): void {
    const { sound } = this;
    sources.bloodMoon.on('start', () => {
      sound.play('sting_blood_moon');
    });
    sources.aurora.on('start', () => {
      sound.play('shimmer', { volume: 0.5, pitch: 0.8 });
    });
    sources.achievements.on('earned', () => {
      sound.play('sting_discovery');
    });
    sources.travel.on('reached', () => {
      sound.play('sting_discovery', { volume: 0.7 });
    });
  }

  public villages(events: EventEmitter<VillagesEvents>): void {
    events.on('creaked', ({ point, volume }) => {
      this.sound.play('mill_creak', {
        position: point,
        volume,
        pitch: EventSounds.MILL_PITCH,
      });
    });
  }

  public weather(lightning: EventEmitter<LightningEvents>): void {
    lightning.on('struck', (distance) => {
      const isClose = distance < EventSounds.CLOSE_THUNDER;
      this.sound.play(isClose ? 'thunder_close' : 'thunder_far', {
        delay: Math.min(EventSounds.THUNDER_DELAY_MAX, distance / 343),
      });
    });
  }

  public springPads(events: EventEmitter<SpringPadsEvents>): void {
    events.on('launched', (at) => {
      this.sound.play('spring_boing', { position: at });
    });
  }

  public ringTrial(events: EventEmitter<RingTrialEvents>): void {
    events.on('taken', ({ taken }) => {
      this.chimeCount(taken);
    });
    events.on('completed', () => {
      this.sound.play('sting_solved');
    });
  }

  public hurdleTrial(events: EventEmitter<HurdleTrialEvents>): void {
    events.on('counted', () => {
      this.chime(-EventSounds.RING_BASE);
    });
    events.on('started', () => {
      this.chime(0);
    });
    events.on('cleared', ({ taken }) => {
      this.chimeCount(taken);
    });
    events.on('failed', () => {
      this.chime(EventSounds.FAIL_NOTE);
    });
    events.on('completed', () => {
      this.sound.play('sting_solved');
    });
  }

  public bats(events: EventEmitter<BatsEvents>): void {
    events.on('engaged', () => {
      this.sound.play('bat_screech', { position: this.inyo(), volume: 0.9 });
    });
    events.on('wingPicked', () => {
      this.sound.play('pluck', { position: this.inyo() });
    });
  }

  public shrines(sources: {
    readonly travel: EventEmitter<ShrineTravelEvents> | null;
    readonly regionUnlock: EventEmitter<RegionUnlockEvents> | null;
  }): void {
    const { sound } = this;
    sources.travel?.on('entering', () => {
      sound.play('teleport');
    });
    sources.regionUnlock?.on('unlock', () => {
      sound.play('sting_region_unlocked');
      sound.play('fog_wipe_swell', { delay: 0.6 });
      sound.play('wall_dissolve', { delay: 1.2, volume: 0.8 });
    });
  }

  public trial(events: EventEmitter<ShrineTrialEvents>): void {
    const { sound } = this;
    events.on('solved', () => {
      sound.play('sting_solved');
      sound.play('inyo_yay', { delay: 0.8, volume: 0.8 });
      sound.play('wake', { delay: 1.2, volume: 0.7 });
    });
    events.on('failed', () => {
      sound.play('ui_denied');
    });
    events.on('hit', () => {
      sound.play('tile_chime', { pitch: 1.2, volume: 0.7 });
    });
    events.on('wallsMoved', (move) => {
      sound.play(`maze_walls_${move}`);
    });
  }

  public tiles(
    events: EventEmitter<TileGridEvents>,
    path: EventEmitter<RememberedPathEvents>,
  ): void {
    const { sound } = this;
    path.on('step', ({ col }) => {
      sound.play('tile_chime', { pitch: 1 + (col % 5) * 0.12 });
    });
    events.on('fail', () => {
      sound.play('ui_denied');
    });
    events.on('reset', () => {
      sound.play('stone_grind', { volume: 0.6 });
    });
  }

  public photo({ mode, view }: PhotoSounds): void {
    const { sound } = this;
    mode.on('opened', () => {
      sound.play('ui_menu_open');
    });
    mode.on('closed', () => {
      sound.play('ui_click');
    });
    view.on('shutter', () => {
      sound.play('ui_click', { pitch: 0.6 });
      sound.play('ui_zoom', { pitch: 1.4 });
    });
  }

  public menus(sources: {
    readonly inventory: EventEmitter<InventoryMenuEvents>;
    readonly map: EventEmitter<MainMapEvents>;
    readonly progress: EventEmitter<ProgressPanelEvents>;
    readonly reward: EventEmitter<{ opened: undefined }>;
    readonly wheel: EventEmitter<ToolWheelEvents>;
    readonly switcher: EventEmitter<SwitcherEvents>;
  }): void {
    const { sound } = this;
    sources.inventory.on('opened', () => {
      sound.play('ui_menu_open');
    });
    sources.inventory.on('closed', () => {
      sound.play('ui_click');
    });
    sources.map.on('opened', () => {
      sound.play('ui_map_unfold');
    });
    sources.map.on('closed', () => {
      sound.play('ui_click');
    });
    sources.inventory.on('potAdded', () => {
      sound.play('fruit_drop', { volume: 0.6, pitch: 1.2 });
    });
    sources.inventory.on('cookStarted', () => {
      this.boil?.stop(0);
      this.boil = sound.loop('pot_boil', { fadeIn: 0.3, playsPaused: true });
    });
    sources.inventory.on('cooked', () => {
      this.boil?.stop(0.25);
      this.boil = null;
      sound.play('ui_item_get');
    });
    sources.inventory.on('denied', () => {
      sound.play('ui_denied');
    });
    sources.progress.on('opened', () => {
      sound.play('ui_menu_open');
    });
    sources.progress.on('closed', () => {
      sound.play('ui_click');
    });
    sources.reward.on('opened', () => {
      sound.play('ui_item_get');
    });
    sources.switcher.on('moved', () => {
      sound.play('ui_zoom');
    });
    sources.switcher.on('equipped', () => {
      sound.play('ui_click', { pitch: 1.3 });
    });
    sources.wheel.on('opened', () => {
      sound.play('ui_menu_open');
    });
    sources.wheel.on('closed', () => {
      sound.play('ui_click');
    });
    sources.wheel.on('moved', () => {
      sound.play('ui_zoom');
    });
    sources.wheel.on('denied', () => {
      sound.play('ui_denied');
    });
  }

  public scope(events: EventEmitter<ScopeEvents>): void {
    const { sound } = this;
    events.on('opened', () => {
      sound.play('ui_menu_open');
    });
    events.on('closed', () => {
      sound.play('ui_click');
    });
    events.on('marked', () => {
      sound.play('ui_click', { pitch: 1.3 });
    });
    events.on('zoomed', () => {
      sound.play('ui_zoom');
    });
    events.on('heatSwitched', (isOn) => {
      sound.play('ui_click', { pitch: isOn ? 1.6 : 0.8 });
    });
    events.on('missed', () => {
      sound.play('ui_denied');
    });
  }

  private quack(at: SoundPosition): void {
    const position = { x: at.x, y: at.y, z: at.z };
    const count = 1 + Math.floor(Math.random() * 3);
    let delay = 0;
    for (let quack = 0; quack < count; quack++) {
      const pitch = 1 - quack * EventSounds.QUACK_DROP;
      this.sound.play('duck_quack', { position, delay, pitch });
      delay += rollRange(EventSounds.QUACK_GAP);
    }
  }

  private chimeCount(taken: number): void {
    const step = EventSounds.RING_SCALE[(taken - 1) % 5] ?? 0;
    const octave = Math.floor((taken - 1) / 5) * 12;
    this.chime(step + octave - EventSounds.RING_BASE);
  }

  private chime(semitones: number): void {
    this.sound.play('tile_chime', {
      position: this.inyo(),
      pitch: 2 ** (semitones / 12),
    });
  }
}
