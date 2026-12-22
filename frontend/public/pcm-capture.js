class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Int16Array(512);
    this.offset = 0;
  }
  process(inputs) {
    for (const sample of inputs[0]?.[0] || []) {
      this.samples[this.offset++] = Math.max(
        -32768,
        Math.min(32767, sample * 32768),
      );
      if (this.offset === 512) {
        this.port.postMessage(this.samples.buffer, [this.samples.buffer]);
        this.samples = new Int16Array(512);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("pcm-capture", Capture);
