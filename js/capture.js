// Processeur audio : envoie le son reçu, en mono, par paquets de 4096 échantillons.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.b = new Float32Array(4096); this.n = 0; this.on = true;
    this.port.onmessage = () => { this.on = false; this.port.postMessage(this.b.slice(0, this.n)); this.port.postMessage(null); };
  }
  process([input]) {
    if (!this.on) return false;
    const frames = input[0]?.length || 128;
    for (let i = 0; i < frames; i++) {
      let x = 0;
      for (const c of input) x += c[i];
      this.b[this.n++] = input.length ? x / input.length : 0;
      if (this.n === 4096) { this.port.postMessage(this.b); this.b = new Float32Array(4096); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
