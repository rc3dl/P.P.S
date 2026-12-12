export class AdapterRegistry {
  #adapters = new Map();
  register(adapter) {
    if (!adapter || typeof adapter.id !== "string" || !adapter.id.trim()) throw new TypeError("Adapter id is required");
    if (typeof adapter.discover !== "function") throw new TypeError("Adapter discover() is required");
    if (this.#adapters.has(adapter.id)) throw new Error("Duplicate adapter: " + adapter.id);
    this.#adapters.set(adapter.id, Object.freeze({...adapter}));
    return this;
  }
  get(id) { return this.#adapters.get(id); }
  list() { return [...this.#adapters.values()].sort((a,b)=>a.id.localeCompare(b.id)); }
}
