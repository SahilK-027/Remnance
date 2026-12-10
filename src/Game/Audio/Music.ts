import { MUSIC } from '../../Config/audio';
import type { MusicScene } from '../../Types/audio';
import { rollRange, shuffle } from '../Utils/random';
import MusicDeck from './MusicDeck';

export default class Music {
  private readonly decks: readonly [MusicDeck, MusicDeck];
  private active: MusicDeck | null; // deck carrying the scene
  private fading: MusicDeck | null; // deck fading the last scene out
  private sceneValue: MusicScene | null;
  private shrine: number; // region of the shrine track
  private waitTime: number; // s until the next world or shrine track, -1 when none waits
  private bag: number[]; // world tracks left this round, shuffled
  private lastWorld: number;
  private isBagNight: boolean;
  private isNight: boolean;
  private away: boolean;

  public constructor(context: AudioContext, output: AudioNode) {
    this.decks = [
      new MusicDeck(context, output),
      new MusicDeck(context, output),
    ];
    this.active = null;
    this.fading = null;
    this.sceneValue = null;
    this.shrine = 0;
    this.waitTime = -1;
    this.bag = [];
    this.lastWorld = -1;
    this.isBagNight = false;
    this.isNight = false;
    this.away = false;
  }

  public get scene(): MusicScene | null {
    return this.sceneValue;
  }

  public get shrineRegion(): number {
    return this.shrine;
  }

  public setScene(scene: MusicScene | null, shrine: number): void {
    if (scene === this.sceneValue && shrine === this.shrine) return;
    const from = this.sceneValue;
    this.sceneValue = scene;
    this.shrine = shrine;
    this.waitTime = -1;
    const { fades, tracks, gain } = MUSIC;
    const isCalming = from === 'danger' || from === 'hunting';
    this.fadeOutActive(isCalming ? fades.calm : fades.scene);
    switch (scene) {
      case null:
        return;
      case 'title':
        this.start(
          tracks.title,
          true,
          gain.title,
          from ? fades.scene : fades.first,
        );
        return;
      case 'credits':
        this.start(tracks.credits, true, gain.credits, fades.scene);
        return;
      case 'hunting':
        this.start(tracks.hunting, true, gain.hunting, fades.scene);
        return;
      case 'danger':
        this.start(tracks.danger, true, gain.danger, fades.danger);
        return;
      case 'shrine':
        this.playShrine();
        return;
      case 'world':
        this.waitTime = isCalming ? MUSIC.returnDelay : MUSIC.firstWorldDelay;
        return;
    }
  }

  public setAway(away: boolean): void {
    if (away === this.away) return;
    this.away = away;
    for (const deck of this.decks) deck.setAway(away);
  }

  public update(delta: number, isNight: boolean): void {
    this.isNight = isNight;
    for (const deck of this.decks) deck.update();
    if (this.active?.hasEnded) {
      this.active = null;
      this.waitTime = rollRange(
        this.sceneValue === 'shrine' ? MUSIC.shrineGap : MUSIC.worldGap,
      );
    }
    if (this.waitTime < 0) return;
    this.waitTime -= delta;
    if (this.waitTime > 0) return;
    this.waitTime = -1;
    if (this.sceneValue === 'world') this.playWorld();
    if (this.sceneValue === 'shrine') this.playShrine();
  }

  public destroy(): void {
    for (const deck of this.decks) deck.destroy();
  }

  private playWorld(): void {
    const list = this.worldList();
    const track = list[this.nextWorld(list.length)];
    if (track) this.start(track, false, MUSIC.gain.world, MUSIC.fades.worldIn);
  }

  private playShrine(): void {
    const track = MUSIC.tracks.shrines[this.shrine];
    if (track) this.start(track, false, MUSIC.gain.shrine, MUSIC.fades.worldIn);
  }

  private worldList(): readonly string[] {
    if (this.isNight !== this.isBagNight) {
      this.bag = [];
      this.lastWorld = -1;
      this.isBagNight = this.isNight;
    }
    return this.isNight ? MUSIC.tracks.worldNight : MUSIC.tracks.worldDay;
  }

  private nextWorld(count: number): number {
    if (this.bag.length === 0) {
      this.bag = shuffle([...Array(count).keys()]);
      const last = this.bag.length - 1;
      if (last > 0 && this.bag[last] === this.lastWorld) {
        [this.bag[0], this.bag[last]] = [this.bag[last] ?? 0, this.bag[0] ?? 0];
      }
    }
    this.lastWorld = this.bag.pop() ?? 0;
    return this.lastWorld;
  }

  private start(
    track: string,
    isLoop: boolean,
    gain: number,
    fade: number,
  ): void {
    const [first, second] = this.decks;
    const deck = first === this.fading ? second : first;
    deck.play(`${MUSIC.base}${track}`, isLoop, gain, fade);
    this.active = deck;
  }

  private fadeOutActive(fade: number): void {
    if (!this.active) return;
    this.active.fadeTo(0, fade);
    this.fading = this.active;
    this.active = null;
  }
}
