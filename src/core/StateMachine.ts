export interface StateHandler<TCtx, TState extends string> {
  enter?: (ctx: TCtx, from: TState | null) => void;
  update?: (ctx: TCtx, dt: number) => TState | void;
  exit?: (ctx: TCtx, to: TState) => void;
}

export class StateMachine<TCtx, TState extends string> {
  private handlers: Map<TState, StateHandler<TCtx, TState>>;
  private current: TState;
  private ctx: TCtx;

  constructor(initial: TState, ctx: TCtx, handlers: Record<TState, StateHandler<TCtx, TState>>) {
    this.current = initial;
    this.ctx = ctx;
    this.handlers = new Map(Object.entries(handlers) as [TState, StateHandler<TCtx, TState>][]);
    this.handlers.get(initial)?.enter?.(ctx, null);
  }

  get state(): TState {
    return this.current;
  }

  setContext(ctx: TCtx): void {
    this.ctx = ctx;
  }

  transition(to: TState): void {
    if (to === this.current) return;
    const from = this.current;
    this.handlers.get(from)?.exit?.(this.ctx, to);
    this.current = to;
    this.handlers.get(to)?.enter?.(this.ctx, from);
  }

  update(dt: number): void {
    const next = this.handlers.get(this.current)?.update?.(this.ctx, dt);
    if (next && next !== this.current) {
      this.transition(next);
    }
  }
}
