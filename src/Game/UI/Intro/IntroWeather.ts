import type { WeatherKind, WeatherParticle } from '../../../Types/intro';

export default class IntroWeather {
  private static readonly COUNTS: Record<WeatherKind, number> = {
    snow: 220,
    leaves: 30,
    petals: 45,
    fireflies: 60,
    motes: 70,
  };
  private static readonly LEAF_COLORS = [
    '#9e583d',
    '#b57e51',
    '#844032',
    '#b59059',
  ];
  private static readonly MAX_RATIO = 2;
  private static readonly FADE_OUT = 0.9;
  private static readonly FADE_IN = 1.2;

  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly particles: WeatherParticle[];
  private kind: WeatherKind | null;
  private nextKind: WeatherKind | null;
  private alpha: number;
  private width: number; // px on the page, not in the canvas
  private height: number;

  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('IntroWeather needs a 2D canvas');
    this.context = context;
    this.particles = [];
    this.kind = null;
    this.nextKind = null;
    this.alpha = 0;
    this.width = 0;
    this.height = 0;
  }

  public set(kind: WeatherKind | null): void {
    this.nextKind = kind;
  }

  public update(delta: number, time: number, glow: string): void {
    const { canvas } = this;
    const ratio = Math.min(window.devicePixelRatio, IntroWeather.MAX_RATIO);
    this.width = canvas.clientWidth;
    this.height = canvas.clientHeight;
    const width = Math.floor(this.width * ratio);
    const height = Math.floor(this.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.context.clearRect(0, 0, this.width, this.height);
    this.fade(delta);
    canvas.style.opacity = String(this.alpha);
    this.fill();
    for (const particle of this.particles)
      this.step(particle, delta, time, glow);
    this.context.globalAlpha = 1;
  }

  private fade(delta: number): void {
    if (this.nextKind === this.kind) {
      this.alpha = Math.min(1, this.alpha + delta / IntroWeather.FADE_IN);
      return;
    }
    this.alpha -= delta / IntroWeather.FADE_OUT;
    if (this.alpha > 0) return;
    this.alpha = 0;
    this.kind = this.nextKind;
    this.particles.length = 0;
  }

  private fill(): void {
    const wanted = this.kind ? IntroWeather.COUNTS[this.kind] : 0;
    while (this.particles.length < wanted) {
      const particle = this.spawn();
      particle.y = Math.random() * this.height;
      this.particles.push(particle);
    }
    if (this.particles.length > wanted) this.particles.length = wanted;
  }

  private spawn(): WeatherParticle {
    const { width, height } = this;
    const random = Math.random;
    const particle: WeatherParticle = {
      x: random() * width,
      y: -10,
      speedX: 0,
      speedY: 0,
      size: 1,
      alpha: 0,
      spin: random() * 6,
      spinSpeed: 0,
      phase: random() * 6,
      color: '',
    };
    switch (this.kind) {
      case 'snow':
        particle.speedX = (random() - 0.3) * 18;
        particle.speedY = 26 + random() * 40;
        particle.size = 0.8 + random() * 2.6 * (random() < 0.15 ? 2.2 : 1);
        particle.alpha = 0.4 + random() * 0.5;
        return particle;
      case 'petals':
        particle.speedX = 18 + random() * 30;
        particle.speedY = 18 + random() * 24;
        particle.size = 3 + random() ** 2 * 5;
        particle.alpha = 0.75;
        particle.spinSpeed = (random() - 0.5) * 3;
        return particle;
      case 'leaves':
        particle.speedX = 20 + random() * 40;
        particle.speedY = 30 + random() * 30;
        particle.size = 5 + random() ** 2 * 9;
        particle.alpha = 0.7;
        particle.spinSpeed = (random() - 0.5) * 4;
        particle.color =
          IntroWeather.LEAF_COLORS[
            Math.floor(random() * IntroWeather.LEAF_COLORS.length)
          ] ?? '';
        return particle;
      case 'fireflies':
        particle.y = height * (0.5 + random() * 0.5);
        particle.speedX = (random() - 0.5) * 10;
        particle.speedY = -6 - random() * 14;
        particle.size = 1.2 + random() * 1.8;
        return particle;
      case 'motes':
      case null:
        particle.y = random() * height;
        particle.speedX = 4 + random() * 8;
        particle.speedY = -2 - random() * 4;
        particle.size = 0.8 + random() * 1.6;
        return particle;
    }
  }

  private step(
    particle: WeatherParticle,
    delta: number,
    time: number,
    glow: string,
  ): void {
    const { width, height } = this;
    particle.x += particle.speedX * delta;
    particle.y += particle.speedY * delta;
    switch (this.kind) {
      case 'snow':
        particle.x += Math.sin(time + particle.y * 0.01) * 0.3;
        if (particle.y > height + 10) Object.assign(particle, this.spawn());
        this.dot(particle, '#f4f6fb');
        return;
      case 'petals':
        particle.spin += particle.spinSpeed * delta;
        particle.x += Math.sin(time * 1.6 + particle.size * 3) * 0.7;
        if (particle.y > height + 10 || particle.x > width + 10) {
          Object.assign(particle, this.spawn(), {
            x: Math.random() * width * 0.7,
          });
        }
        this.leaf(particle, '#c7a1af', 1.3, 0.8);
        return;
      case 'leaves':
        particle.spin += particle.spinSpeed * delta;
        particle.x += Math.sin(time * 2 + particle.size) * 0.6;
        if (particle.y > height + 10 || particle.x > width + 10) {
          Object.assign(particle, this.spawn(), {
            x: Math.random() * width * 0.6,
          });
        }
        this.leaf(particle, particle.color, 1.6, 0.7);
        return;
      case 'fireflies':
      case 'motes':
      case null:
        this.glimmer(particle, delta, time, glow);
        return;
    }
  }

  private dot(particle: WeatherParticle, color: string): void {
    const { context } = this;
    context.globalAlpha = particle.alpha;
    context.fillStyle = color;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    context.fill();
  }

  private leaf(
    particle: WeatherParticle,
    color: string,
    long: number,
    wide: number,
  ): void {
    const { context } = this;
    context.globalAlpha = particle.alpha;
    context.fillStyle = color;
    context.save();
    context.translate(particle.x, particle.y);
    context.rotate(particle.spin);
    context.beginPath();
    const reach = particle.size * long;
    const tumble = Math.cos(particle.spin * 1.7 + particle.phase);
    const belly = particle.size * wide * 1.6 * (0.2 + 0.8 * Math.abs(tumble));
    context.moveTo(-reach, 0);
    context.quadraticCurveTo(-reach * 0.1, -belly, reach, 0);
    context.quadraticCurveTo(-reach * 0.1, belly, -reach, 0);
    context.fill();
    context.restore();
  }

  private glimmer(
    particle: WeatherParticle,
    delta: number,
    time: number,
    glow: string,
  ): void {
    const { context } = this;
    const { width, height } = this;
    const isFirefly = this.kind === 'fireflies';
    const twinkle = 0.5 + 0.5 * Math.sin(time * 2 + particle.phase);
    particle.alpha = Math.min(1, particle.alpha + delta * 0.5);
    if (particle.y < -10 || particle.x > width + 10) {
      Object.assign(particle, this.spawn(), {
        y: height * (0.4 + Math.random() * 0.6),
        x: Math.random() * width,
      });
    }
    context.globalAlpha =
      particle.alpha * (isFirefly ? 0.4 + 0.6 * twinkle : 0.35 + 0.3 * twinkle);
    context.fillStyle = glow;
    context.shadowColor = glow;
    context.shadowBlur = isFirefly ? 12 : 6;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
  }
}
