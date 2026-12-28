/** Smallest thing `useSyncExternalStore` can read: a value with subscribers. */
export class Observable<T> {
  private readonly listeners = new Set<() => void>();

  constructor(private value: T) {}

  getSnapshot = (): T => this.value;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  protected publish(next: T): void {
    this.value = next;
    this.listeners.forEach((listener) => listener());
  }
}
