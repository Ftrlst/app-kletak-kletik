export type EventHandler<T = unknown> = (payload: T) => void | Promise<void>;

/**
 * Internal EventBus for decoupled module communication (Blueprint Section 5).
 */
export class EventBus {
  private handlers = new Map<string, EventHandler[]>();

  subscribe<T = unknown>(eventName: string, handler: EventHandler<T>): () => void {
    const list = this.handlers.get(eventName) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(eventName, list);
    return () => {
      const current = this.handlers.get(eventName) ?? [];
      this.handlers.set(
        eventName,
        current.filter((h) => h !== handler),
      );
    };
  }

  async publish<T = unknown>(eventName: string, payload: T): Promise<void> {
    const list = this.handlers.get(eventName) ?? [];
    for (const handler of list) {
      await handler(payload);
    }
  }
}
