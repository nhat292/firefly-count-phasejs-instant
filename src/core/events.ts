type Handler = (...args: any[]) => void;

/** Tiny event emitter, independent of Phaser so core services stay testable. */
export class Emitter {
  private handlers = new Map<string, Set<Handler>>();
  on(event: string, fn: Handler): () => void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(fn);
    return () => this.off(event, fn);
  }
  off(event: string, fn: Handler): void {
    this.handlers.get(event)?.delete(fn);
  }
  emit(event: string, ...args: any[]): void {
    this.handlers.get(event)?.forEach((fn) => fn(...args));
  }
}
