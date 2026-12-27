// Average each source interval into 16 kHz mono PCM16, in 20 ms frames.
class GuideInput extends AudioWorkletProcessor {
  frame = new Int16Array(320)
  offset = 0
  phase = 0
  sum = 0
  count = 0
  process(inputs) {
    const mono = inputs[0]?.[0]
    if (!mono) return true
    for (const value of mono) {
      this.sum += value
      this.count++
      this.phase += 16000
      if (this.phase < sampleRate) continue
      this.phase -= sampleRate
      const sample = Math.max(-1, Math.min(1, this.sum / this.count))
      this.frame[this.offset++] = sample * (sample < 0 ? 32768 : 32767)
      this.sum = this.count = 0
      if (this.offset === this.frame.length) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer])
        this.frame = new Int16Array(320)
        this.offset = 0
      }
    }
    return true
  }
}
registerProcessor('guide-input', GuideInput)
