import type * as THREE from 'three';
import fragmentShader from '../../../Shaders/Intro/sky.frag';
import vertexShader from '../../../Shaders/Intro/sky.vert';
import type { SkyState } from '../../../Types/intro';

type SkyUniform =
  | 'uResolution'
  | 'uTime'
  | 'uIsMist'
  | 'uTop'
  | 'uBottom'
  | 'uFog'
  | 'uGlow'
  | 'uGlowAt'
  | 'uGlowStrength'
  | 'uShafts'
  | 'uFogAmount'
  | 'uVeil'
  | 'uSun'
  | 'uCreep';

export default class IntroSky {
  private static readonly RESOLUTION = 0.5; // share of the screen size, soft and cheap
  private static readonly UNIFORMS: readonly SkyUniform[] = [
    'uResolution',
    'uTime',
    'uIsMist',
    'uTop',
    'uBottom',
    'uFog',
    'uGlow',
    'uGlowAt',
    'uGlowStrength',
    'uShafts',
    'uFogAmount',
    'uVeil',
    'uSun',
    'uCreep',
  ];

  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private readonly isMist: boolean;
  private readonly locations: ReadonlyMap<SkyUniform, WebGLUniformLocation>;

  public constructor(canvas: HTMLCanvasElement, isMist: boolean) {
    this.canvas = canvas;
    this.isMist = isMist;
    const gl = canvas.getContext('webgl', {
      premultipliedAlpha: true,
      alpha: true,
      antialias: false,
    });
    if (!gl) throw new Error('IntroSky needs WebGL');
    this.gl = gl;
    this.program = this.createProgram();
    this.buffer = this.createTriangle();
    this.locations = this.findUniforms();
  }

  public draw(state: SkyState, time: number): void {
    const { gl, canvas } = this;
    const width = Math.floor(canvas.clientWidth * IntroSky.RESOLUTION);
    const height = Math.floor(canvas.clientHeight * IntroSky.RESOLUTION);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    this.setVector('uResolution', width, height);
    this.setNumber('uTime', time);
    this.setNumber('uIsMist', this.isMist ? 1 : 0);
    this.setColor('uTop', state.top);
    this.setColor('uBottom', state.bottom);
    this.setColor('uFog', state.fog);
    this.setColor('uGlow', state.glow);
    this.setVector('uGlowAt', state.glowAt.x, state.glowAt.y);
    this.setNumber('uGlowStrength', state.glowStrength);
    this.setNumber('uShafts', state.shafts);
    this.setNumber('uFogAmount', state.fogAmount);
    this.setNumber('uVeil', state.veil);
    this.setNumber('uSun', state.sun);
    this.setNumber('uCreep', state.creep);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  public destroy(): void {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteProgram(this.program);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private createProgram(): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram();
    gl.attachShader(program, this.compile(gl.VERTEX_SHADER, vertexShader));
    gl.attachShader(program, this.compile(gl.FRAGMENT_SHADER, fragmentShader));
    gl.bindAttribLocation(program, 0, 'position');
    gl.linkProgram(program);
    return program;
  }

  private compile(kind: number, source: string): WebGLShader {
    const shader = this.gl.createShader(kind);
    if (!shader) throw new Error('IntroSky could not create a shader');
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    return shader;
  }

  private createTriangle(): WebGLBuffer {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return buffer;
  }

  private findUniforms(): ReadonlyMap<SkyUniform, WebGLUniformLocation> {
    const locations = new Map<SkyUniform, WebGLUniformLocation>();
    for (const name of IntroSky.UNIFORMS) {
      const location = this.gl.getUniformLocation(this.program, name);
      if (location) locations.set(name, location);
    }
    return locations;
  }

  private setNumber(name: SkyUniform, value: number): void {
    const location = this.locations.get(name);
    if (location) this.gl.uniform1f(location, value);
  }

  private setVector(name: SkyUniform, x: number, y: number): void {
    const location = this.locations.get(name);
    if (location) this.gl.uniform2f(location, x, y);
  }

  private setColor(name: SkyUniform, color: THREE.Color): void {
    const location = this.locations.get(name);
    if (location) this.gl.uniform3f(location, color.r, color.g, color.b);
  }
}
