import * as THREE from 'three';
import type { TimedLine } from '../../../Types/intro';

export default class IntroScenes {
  private static readonly BAT_SIZES = [
    0.55, 0.9, 1.3, 2.8, 0.7, 1.05, 1.9, 0.45,
  ];
  private static readonly FLIPBOOK_FPS = 12;
  private static readonly LEAP_FRAMES = 16;
  private static readonly PADDLE_FRAMES = 22;
  // s into the leap flipbook when the paws leave the ground, and how long the travel lasts; distance and height in scene units, the wolf faces left.
  private static readonly POUNCE = {
    launch: 0.7,
    flight: 0.45,
    distance: -70,
    height: 22,
  };
  private static readonly MOONRISE = { settle: 3, depth: 330 };
  private static readonly SUNRISE_DEPTH = 230;
  private static readonly SUN_TRAVEL = 60; // how far a rising or setting sun or moon moves in one scene
  private static readonly SUN_TIME = 12;
  private static readonly FLOOD_RADIUS = 640;
  private static readonly MIST_DEPTH = 260;
  private static readonly STRIDE = { speed: 4.2, hip: 15, knee: 34, bob: 1.6 };
  private static readonly MAP_OPENING = -Math.PI / 2; // the Blue land lies at the top of the map

  private root: SVGGElement | null;
  private lines: readonly TimedLine[];
  private creep: number;

  public constructor() {
    this.root = null;
    this.lines = [];
    this.creep = 0;
  }

  public get creepTarget(): number {
    return this.creep;
  }

  public update(
    scene: number,
    time: number,
    root: SVGGElement,
    lines: readonly TimedLine[],
  ): void {
    this.root = root;
    this.lines = lines;
    switch (scene) {
      case 0:
        this.tenders(time);
        return;
      case 1:
        this.riverStones(time);
        return;
      case 2:
        this.greatTree(time);
        return;
      case 3:
        this.leaving(time);
        return;
      case 4:
        this.emptyHamlet(time);
        return;
      case 5:
        this.mistBorn(time);
        return;
      case 6:
        this.wallsOfLight(time);
        return;
      case 7:
        this.wolves(time);
        return;
      case 8:
        this.bats(time);
        return;
      case 9:
        this.spokenAgain(time);
        return;
      case 10:
        this.companions(time);
        return;
      case 11:
        this.awaken(time);
        return;
      case 12:
        this.notYet(time);
        return;
    }
  }

  private static share(time: number, start: number, length: number): number {
    return THREE.MathUtils.clamp((time - start) / length, 0, 1);
  }

  private static ease(time: number, start: number, length: number): number {
    return THREE.MathUtils.smoothstep(time, start, start + length);
  }

  private static pounce(time: number): string {
    const { launch, flight, distance, height } = IntroScenes.POUNCE;
    const progress = IntroScenes.share(time, launch, flight);
    const x = distance * THREE.MathUtils.smoothstep(progress, 0, 1);
    const y = -height * Math.sin(progress * Math.PI);
    const breath = 1 + Math.sin(time * 3.4) * 0.014 * progress;
    return `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1 ${breath.toFixed(4)})`;
  }

  private static walk(figure: SVGElement, time: number, index: number): void {
    const { speed, hip, knee, bob } = IntroScenes.STRIDE;
    const phase = time * speed + index * 1.3;
    const swing = Math.sin(phase);
    const lift = Math.cos(phase);
    const pose = (leg: string, side: number): void => {
      figure
        .querySelector(leg)
        ?.setAttribute(
          'transform',
          `rotate(${(swing * side * hip).toFixed(1)} 0 -52)`,
        );
      const bend = 4 + Math.max(0, -lift * side) * knee;
      figure
        .querySelector(`${leg} .shin`)
        ?.setAttribute('transform', `rotate(${bend.toFixed(1)} 0 -27)`);
    };
    pose('.l', 1);
    pose('.r', -1);
    figure
      .querySelector('.lamp')
      ?.setAttribute(
        'transform',
        `rotate(${(Math.sin(phase * 0.9 - 0.8) * 6).toFixed(1)} 45 -101)`,
      );
    figure
      .querySelector('.a')
      ?.setAttribute(
        'transform',
        `rotate(${(-swing * hip).toFixed(1)} -3 -81)`,
      );
    figure
      .querySelector('.fig')
      ?.setAttribute(
        'transform',
        `translate(0 ${(-Math.abs(lift) * bob).toFixed(2)})`,
      );
  }

  private static index(element: SVGElement): number {
    return Number(element.dataset.i ?? 0);
  }

  private all(selector: string): SVGElement[] {
    return this.root
      ? [...this.root.querySelectorAll<SVGElement>(selector)]
      : [];
  }

  private one(selector: string): SVGElement | null {
    return this.root?.querySelector<SVGElement>(selector) ?? null;
  }

  private flip(selector: string, frame: number): void {
    for (const path of this.all(selector)) {
      path.style.visibility =
        IntroScenes.index(path) === frame ? 'visible' : 'hidden';
    }
  }

  private start(line: number): number {
    return this.lines[line]?.start ?? 0;
  }

  private length(line: number): number {
    return this.lines[line]?.length ?? 0;
  }

  private sun(selector: string, time: number, from: number, to: number): void {
    const travel = IntroScenes.ease(time, 0, IntroScenes.SUN_TIME);
    this.one(selector)?.setAttribute(
      'transform',
      `translate(0 ${((from + (to - from) * travel) * IntroScenes.SUN_TRAVEL).toFixed(1)})`,
    );
  }

  private tenders(time: number): void {
    this.sun('#in-sun1', time, 1, 0);
    for (const figure of this.all('#in-walkers .w')) {
      const index = IntroScenes.index(figure);
      const x = 400 + index * 130 + time * 40;
      figure.setAttribute(
        'transform',
        `translate(${String(x)} 754) scale(${String(1.25 - index * 0.08)})`,
      );
      IntroScenes.walk(figure, time, index);
    }
  }

  private riverStones(time: number): void {
    const lit = this.start(0) + 2.3;
    this.all('.rn').forEach((rune, index) => {
      const glow = IntroScenes.ease(time, lit + index * 0.3, 0.8);
      rune.style.opacity = String(
        0.14 + 0.86 * glow * (0.8 + 0.2 * Math.sin(time * 2 + index)),
      );
    });
    this.all('.rip path').forEach((ripple, index) => {
      ripple.setAttribute(
        'transform',
        `translate(${String(Math.sin(time * 0.9 + index) * 7)} 0)`,
      );
    });
  }

  private greatTree(time: number): void {
    for (const leaves of this.all('.sway')) {
      const index = IntroScenes.index(leaves);
      const lean =
        Math.sin(time * 0.75 - index * 0.7) * 0.5 +
        Math.sin(time * 1.8 - index * 1.1) * 0.22;
      leaves.setAttribute(
        'transform',
        `rotate(${(lean * (0.7 + index * 0.25)).toFixed(3)} 800 640)`,
      );
    }
    const comer = this.one('#in-comer');
    if (comer) {
      comer.setAttribute(
        'transform',
        `translate(${String(230 + time * 36)} 778) scale(1.05)`,
      );
      IntroScenes.walk(comer, time, 0);
    }
    this.all('#in-rest .lamp').forEach((lamp, index) => {
      lamp.style.opacity = String(
        0.75 + 0.25 * Math.sin(time * 1.8 + index * 2),
      );
    });
  }

  private leaving(time: number): void {
    this.sun('#in-sun4', time, -0.5, 1);
    const leave = this.start(2);
    for (const figure of this.all('#in-leavers .w')) {
      const index = IntroScenes.index(figure);
      const x = 760 + index * 150 + time * (22 + index * 3);
      const y = 712 - time * 1.4;
      const scale = Math.max(0.3, 0.92 - time * 0.018 - index * 0.05);
      figure.setAttribute(
        'transform',
        `translate(${String(x)} ${String(y)}) scale(${String(scale)})`,
      );
      IntroScenes.walk(figure, time, index);
      const lamp = figure.querySelector<SVGElement>('.lamp');
      if (lamp) {
        lamp.style.opacity = String(
          1 - IntroScenes.ease(time, leave + index * 1.1, 1.2),
        );
      }
      figure.style.opacity = String(
        1 - IntroScenes.ease(time, leave + 0.5 + index * 0.6, 1.8),
      );
    }
  }

  private emptyHamlet(time: number): void {
    const vanish = this.start(0);
    for (const window of this.all('.win')) {
      const index = IntroScenes.index(window);
      window.style.fill = '#ffcf8a';
      window.style.opacity = String(
        0.9 * (1 - IntroScenes.ease(time, vanish + 0.8 + index * 1.1, 1.4)),
      );
    }
    const runes = 0.9 * (1 - IntroScenes.ease(time, vanish + 1.5, 3.2));
    for (const rune of this.all('.rn')) rune.style.opacity = String(runes);
    this.one('#in-swing')?.setAttribute(
      'transform',
      `rotate(${String(Math.sin(time * 1.4) * 9)} 38 -160)`,
    );
  }

  private mistBorn(time: number): void {
    const spread = this.start(1);
    const closed = this.start(3) + this.length(3);
    this.creep =
      0.18 * IntroScenes.ease(time, this.start(0) + 1.5, 2.5) +
      0.82 * IntroScenes.ease(time, spread - 0.3, closed - spread + 0.6);
  }

  private wallsOfLight(time: number): void {
    const raise = this.start(1);
    this.creep = 1 - IntroScenes.ease(time, this.start(0) - 0.3, 3.4);
    const wake = IntroScenes.ease(time, this.start(0) - 0.3, 3);
    const sleep = IntroScenes.ease(time, this.start(4) + 0.8, 2.6);
    const light = (wake * (1 - 0.88 * sleep)).toFixed(3);
    for (const glow of this.all('.gl,.gls')) glow.style.opacity = light;
    const wall = IntroScenes.ease(time, raise + 0.4, 3) * (1 - 0.45 * sleep);
    for (const barrier of this.all('.barrier'))
      barrier.style.opacity = wall.toFixed(3);
    const push = IntroScenes.ease(time, raise, 3.4);
    this.all('#in-curse .roll').forEach((roll, index) => {
      const depth = IntroScenes.MIST_DEPTH + index * 40;
      roll.setAttribute(
        'transform',
        `translate(0 ${(depth * (1 - push) - 190).toFixed(1)})`,
      );
    });
  }

  private wolves(time: number): void {
    const moonRise = IntroScenes.ease(
      time,
      0,
      this.start(1) + IntroScenes.MOONRISE.settle,
    );
    this.one('#in-moon')?.setAttribute(
      'transform',
      `translate(0 ${((1 - moonRise) * IntroScenes.MOONRISE.depth).toFixed(1)})`,
    );
    const alpha = this.one('#in-alpha');
    if (alpha) {
      const howl = IntroScenes.ease(time, this.start(1) + 0.6, 1.8);
      const breath = Math.sin(time * 1.7) * 0.35 * howl;
      alpha.style.opacity = String(
        IntroScenes.ease(time, this.start(1) - 1.2, 1.6),
      );
      alpha.setAttribute(
        'transform',
        `rotate(${((1 - howl) * 9 + breath).toFixed(2)} 900 614)`,
      );
    }
    this.all('#in-pack .wolf').forEach((wolf, index) => {
      const arrive = IntroScenes.ease(
        time,
        this.start(1) + 1.4 + index * 0.6,
        1.6,
      );
      wolf.style.opacity = String(arrive);
      wolf.setAttribute(
        'transform',
        `translate(${((arrive - 1) * 34).toFixed(1)} 0)`,
      );
    });
    const hunter = this.one('#in-hunter');
    if (hunter) {
      hunter.style.opacity = String(
        IntroScenes.ease(time, this.start(2) - 0.4, 0.6),
      );
    }
    const leapTime = Math.max(0, time - (this.start(2) + 0.2));
    this.one('.leap')?.setAttribute('transform', IntroScenes.pounce(leapTime));
    this.flip(
      '.leapf',
      Math.min(
        Math.floor(leapTime * IntroScenes.FLIPBOOK_FPS),
        IntroScenes.LEAP_FRAMES - 1,
      ),
    );
    this.eyes(time, this.start(0) + 0.9, 0.35, 0.5, 4.1);
  }

  private bats(time: number): void {
    const flight = time - 0.2;
    for (const bat of this.all('#in-bats .bat')) {
      const index = IntroScenes.index(bat);
      const x = 1700 + ((index * 97) % 900) - flight * (300 + (index % 5) * 34);
      const y =
        150 +
        ((index * 53) % 420) -
        flight * (6 + (index % 4) * 5) +
        Math.sin(time * 2.1 + index) * 22 +
        Math.sin(time * 0.9 + (index % 3)) * 34;
      const size =
        IntroScenes.BAT_SIZES[index % IntroScenes.BAT_SIZES.length] ?? 1;
      const beat = time * (13 - size * 2) + index * 1.9;
      const flap = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(beat));
      const bank = ((index * 37) % 70) - 35 + Math.sin(time * 1.7 + index) * 8;
      bat.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${bank.toFixed(1)}) scale(${String(size)} ${(size * flap).toFixed(2)})`,
      );
    }
    this.eyes(time, this.start(0) + 1.2, 0.25, 0.5, 3.3);
  }

  private eyes(
    time: number,
    start: number,
    stagger: number,
    length: number,
    blinkEvery: number,
  ): void {
    for (const pair of this.all('#in-eyes .pair')) {
      const index = IntroScenes.index(pair);
      const open = IntroScenes.share(time, start + index * stagger, length);
      const blink = (time + index * 1.3) % blinkEvery < 0.13 ? 0.1 : 1;
      pair.style.opacity = String(open * blink * 0.9);
    }
  }

  private spokenAgain(time: number): void {
    const lit = IntroScenes.ease(time, this.start(1) + 1.7, 1.6);
    for (const rune of this.all('.rn')) {
      rune.style.opacity = String(
        0.05 + 0.95 * lit * (0.85 + 0.15 * Math.sin(time * 2.4)),
      );
    }
    this.sun('#in-moon10', time, 0.6, 0);
    for (const ground of this.all('.halo'))
      ground.style.opacity = String(lit * 0.75);
  }

  private companions(time: number): void {
    this.one('#in-boatg')?.setAttribute(
      'transform',
      `translate(${(-120 + time * 44).toFixed(1)} ${(556 + Math.sin(time * 1.6) * 3).toFixed(1)}) rotate(${(Math.sin(time * 1.1) * 1.1).toFixed(2)})`,
    );
    this.flip(
      '.paddlef',
      Math.floor(time * IntroScenes.FLIPBOOK_FPS) % IntroScenes.PADDLE_FRAMES,
    );
    const leap = IntroScenes.share(time, 2.6, 1.5);
    const koi = this.one('#in-koi');
    if (koi) {
      const x = 980 + leap * 170;
      const y = 700 - Math.sin(leap * Math.PI) * 150;
      koi.setAttribute(
        'transform',
        `translate(${String(x)} ${String(y)}) rotate(${String(-40 + leap * 80)}) scale(-1 1)`,
      );
      koi.style.opacity = leap > 0 && leap < 1 ? '1' : '0';
    }
    const splash = this.one('#in-splash');
    if (splash) {
      const size = Math.max(
        1 - Math.abs(time - 2.7) * 2.2,
        1 - Math.abs(time - 4.15) * 2.2,
        0,
      );
      splash.style.opacity = String(size);
      splash.setAttribute(
        'transform',
        `translate(${String(time < 3.4 ? 985 : 1150)} 704) scale(${String(0.7 + (1 - size) * 0.6)})`,
      );
    }
    this.one('#in-owlb')?.setAttribute(
      'transform',
      `rotate(${String(-6 + Math.sin(time * 0.6) * 5)} 0 -70)`,
    );
    const owlEyes = this.one('#in-owleyes');
    if (owlEyes) {
      const blink = time % 3.7 < 0.14 ? 0.1 : 1;
      owlEyes.setAttribute(
        'transform',
        `translate(0 ${String(-136 * (1 - blink))}) scale(1 ${String(blink)})`,
      );
    }
    const macaw = this.one('#in-mavi');
    if (macaw) {
      const y = 280 - Math.sin(time * 0.5) * 70;
      macaw.setAttribute('x', String(-260 + time * 190));
      macaw.setAttribute('y', String(y + Math.sin(time * 7) * 4));
    }
  }

  private awaken(time: number): void {
    const awaken = this.start(0);
    const named = this.start(1) + this.length(1);
    const shrineWake = IntroScenes.ease(time, awaken + 0.1, 1);
    const flood = 1 - (1 - IntroScenes.share(time, awaken + 0.9, 3.2)) ** 2;
    const flame = Math.sin(time * 7.3) * 0.05 + Math.sin(time * 3.1) * 0.07;
    for (const light of this.all('.flicker'))
      light.style.opacity = String(0.88 + flame);
    const wallsFall = IntroScenes.ease(time, awaken + 1.7, 1.2);
    const reveal = IntroScenes.ease(time, awaken + 0.9, 3);
    for (const wall of this.all('.ewall')) {
      const index = IntroScenes.index(wall);
      const pulse = 0.75 + 0.25 * Math.sin(time * 3 + index);
      const isBlue = index <= 1;
      wall.style.opacity = String((isBlue ? 1 - wallsFall : 1) * pulse);
      if (isBlue) wall.setAttribute('stroke-width', String(5 + wallsFall * 10));
    }
    for (const cloud of this.all('.cl')) this.driftCloud(cloud, time, reveal);
    const wipe = this.one('.wipe');
    if (wipe) {
      wipe.setAttribute('r', String(flood * IntroScenes.FLOOD_RADIUS));
      wipe.style.opacity = String(flood > 0 ? (1 - flood) * 0.8 : 0);
    }
    for (const region of this.all('.blue')) {
      region.style.opacity = String(Math.min(1, reveal * 4));
    }
    this.one('#in-flood circle')?.setAttribute(
      'r',
      String(flood * IntroScenes.FLOOD_RADIUS),
    );
    for (const shrine of this.all('.shr.b')) {
      shrine.style.opacity = String(0.4 + shrineWake * 0.6);
    }
    for (const name of this.all('.rname')) {
      name.style.opacity = String(IntroScenes.ease(time, named - 1.3, 1.2));
    }
  }

  private driftCloud(cloud: SVGElement, time: number, reveal: number): void {
    const angle = Number(cloud.dataset.a ?? 0);
    cloud.dataset.ox ??= cloud.getAttribute('cx') ?? '0';
    cloud.dataset.oy ??= cloud.getAttribute('cy') ?? '0';
    const isNear = Math.cos(angle - IntroScenes.MAP_OPENING) > 0.6;
    const push = isNear ? reveal * 240 : Math.sin(time * 0.4 + angle) * 8;
    cloud.setAttribute(
      'cx',
      String(Number(cloud.dataset.ox) + Math.cos(angle) * push),
    );
    cloud.setAttribute(
      'cy',
      String(Number(cloud.dataset.oy) + Math.sin(angle) * push * 0.8),
    );
    cloud.style.opacity = isNear ? String(1 - reveal) : '1';
  }

  private notYet(time: number): void {
    const pulse = 0.7 + 0.3 * Math.sin(time * 1.6);
    const wake = IntroScenes.ease(time, this.start(2) - 0.2, 1.6);
    const dawn = IntroScenes.ease(time, this.start(1) - 0.4, 4);
    this.one('#in-dawn')?.setAttribute(
      'transform',
      `translate(0 ${((1 - dawn) * IntroScenes.SUNRISE_DEPTH).toFixed(1)})`,
    );
    for (const beam of this.all('.beam')) {
      beam.style.opacity = String(wake * (0.3 + 0.14 * pulse));
    }
    this.one('#in-inyo')?.setAttribute(
      'transform',
      `translate(800 768) scale(1 ${(1 + Math.sin(time * 2) * 0.012).toFixed(4)})`,
    );
    const macaw = this.one('#in-mavi2');
    if (macaw) {
      macaw.setAttribute('x', String(180 + time * 62));
      macaw.setAttribute(
        'y',
        String(430 - Math.sin(time * 0.42) * 90 + Math.sin(time * 7) * 3),
      );
    }
  }
}
