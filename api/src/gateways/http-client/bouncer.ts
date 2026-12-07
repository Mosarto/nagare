import type { Clock } from '../../models/clock'
import { CircuitState, type ProviderHealth } from '../../models/provider'
import { UpstreamUnavailable } from './errors'

export interface BouncerOptions {
  maxConcurrent: number
  minIntervalMs: number
  maxQueue: number
  failureThreshold: number
  cooldownMs: number
  maxCooldownMs: number
}

export class Bouncer {
  private active = 0
  private lastStart = Number.NEGATIVE_INFINITY
  private readonly queue: Array<{ start: () => void; reject: (error: Error) => void }> = []
  private timer: ReturnType<typeof setTimeout> | null = null
  private state: CircuitState = CircuitState.Closed
  private failures = 0
  private openUntil = 0
  private cooldown: number
  private probing = false

  constructor(
    private readonly options: BouncerOptions,
    private readonly clock: Clock,
  ) {
    this.cooldown = options.cooldownMs
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    const probe = this.admit()
    if (this.queue.length >= this.options.maxQueue) {
      if (probe) this.probing = false
      throw new UpstreamUnavailable('upstream queue is full', 5)
    }
    try {
      await this.acquire()
    } catch (error) {
      if (probe) this.probing = false
      throw error
    }
    try {
      const result = await task()
      this.onSuccess(probe)
      return result
    } catch (error) {
      if (error instanceof UpstreamUnavailable) this.onFailure(error)
      else if (probe) this.onSuccess(probe)
      throw error
    } finally {
      if (probe) this.probing = false
      this.release()
    }
  }

  health(): ProviderHealth {
    return {
      state: this.currentState(),
      active: this.active,
      queued: this.queue.length,
      retryAfterSec: this.state === CircuitState.Closed ? 0 : this.retryAfter(),
    }
  }

  private admit(): boolean {
    const state = this.currentState()
    if (state === CircuitState.Open) throw this.unavailable('upstream circuit is open')
    if (state === CircuitState.HalfOpen) {
      if (this.probing) throw this.unavailable('upstream circuit is probing')
      this.probing = true
      return true
    }
    return false
  }

  private currentState(): CircuitState {
    if (this.state === CircuitState.Open && this.clock.now() >= this.openUntil)
      this.state = CircuitState.HalfOpen
    return this.state
  }

  private onSuccess(probe: boolean): void {
    if (!probe && this.state !== CircuitState.Closed) return
    this.failures = 0
    this.state = CircuitState.Closed
    this.cooldown = this.options.cooldownMs
  }

  private onFailure(error: UpstreamUnavailable): void {
    this.failures++
    const halfOpen = this.state === CircuitState.HalfOpen
    if (error.trip || halfOpen || this.failures >= this.options.failureThreshold) {
      if (halfOpen) this.cooldown = Math.min(this.cooldown * 2, this.options.maxCooldownMs)
      this.state = CircuitState.Open
      const wait = Math.min(Math.max(this.cooldown, error.retryAfterSec * 1000), this.options.maxCooldownMs)
      this.openUntil = Math.max(this.openUntil, this.clock.now() + wait)
    }
  }

  private retryAfter(): number {
    return Math.max(1, Math.ceil((this.openUntil - this.clock.now()) / 1000))
  }

  private unavailable(message: string): UpstreamUnavailable {
    return new UpstreamUnavailable(message, this.retryAfter())
  }

  private acquire(): Promise<void> {
    return new Promise((start, reject) => {
      this.queue.push({ start, reject })
      this.pump()
    })
  }

  private release(): void {
    this.active--
    this.pump()
  }

  private pump(): void {
    if (this.timer) return
    if (this.currentState() === CircuitState.Open) {
      const error = this.unavailable('upstream circuit is open')
      for (const waiting of this.queue.splice(0)) waiting.reject(error)
      return
    }
    while (this.queue.length > 0 && this.active < this.options.maxConcurrent) {
      const wait = this.lastStart + this.options.minIntervalMs - this.clock.now()
      if (wait > 0) {
        this.timer = setTimeout(() => {
          this.timer = null
          this.pump()
        }, wait)
        return
      }
      this.active++
      this.lastStart = this.clock.now()
      this.queue.shift()?.start()
    }
  }
}
