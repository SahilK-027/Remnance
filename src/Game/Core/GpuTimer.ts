interface TimerQueryExtension {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

export default class GpuTimer {
  private static readonly QUERY_COUNT = 4; // results arrive frames later, so several stay in flight
  private static readonly SMOOTHING = 0.1;

  private readonly gl: WebGL2RenderingContext;
  private readonly extension: TimerQueryExtension | null;
  private readonly queries: WebGLQuery[];
  private oldest: number;
  private inFlight: number;
  private running: boolean;
  private msValue: number;

  public recording: number[] | null; // takes the ms of every measured frame while set

  public constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.extension = gl.getExtension(
      'EXT_disjoint_timer_query_webgl2',
    ) as TimerQueryExtension | null;
    this.queries = [];
    if (this.extension) {
      for (let i = 0; i < GpuTimer.QUERY_COUNT; i++)
        this.queries.push(gl.createQuery());
    }
    this.oldest = 0;
    this.inFlight = 0;
    this.running = false;
    this.msValue = 0;
    this.recording = null;
  }

  public get isSupported(): boolean {
    return this.extension !== null;
  }

  public get ms(): number {
    return this.msValue;
  }

  public begin(): void {
    if (!this.extension) return;
    this.collect();
    if (this.inFlight === GpuTimer.QUERY_COUNT) return;
    const next = (this.oldest + this.inFlight) % GpuTimer.QUERY_COUNT;
    const query = this.queries[next];
    if (!query) return;
    this.gl.beginQuery(this.extension.TIME_ELAPSED_EXT, query);
    this.running = true;
  }

  public end(): void {
    if (!this.extension || !this.running) return;
    this.gl.endQuery(this.extension.TIME_ELAPSED_EXT);
    this.running = false;
    this.inFlight++;
  }

  public destroy(): void {
    for (const query of this.queries) this.gl.deleteQuery(query);
    this.queries.length = 0;
    this.inFlight = 0;
  }

  private collect(): void {
    if (!this.extension) return;
    const { gl } = this;
    const disjoint = gl.getParameter(this.extension.GPU_DISJOINT_EXT) === true;
    while (this.inFlight > 0) {
      const query = this.queries[this.oldest];
      if (!query) return;
      if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) !== true)
        return;
      if (!disjoint) {
        const nanoseconds = gl.getQueryParameter(
          query,
          gl.QUERY_RESULT,
        ) as number;
        const ms = nanoseconds / 1e6;
        this.msValue += (ms - this.msValue) * GpuTimer.SMOOTHING;
        this.recording?.push(ms);
      }
      this.oldest = (this.oldest + 1) % GpuTimer.QUERY_COUNT;
      this.inFlight--;
    }
  }
}
