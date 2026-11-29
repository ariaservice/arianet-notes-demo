import type { Auth } from './auth'

/** One row change delivered by Postgres Changes. */
export interface RowChange<T> {
  type: 'INSERT' | 'UPDATE' | 'DELETE'
  /** The row after the change (INSERT and UPDATE). */
  record: T | null
  /** Before the change; with RLS on, only the primary key for DELETE. */
  old_record: Partial<T> | null
}

/** connecting → live; offline while the connection is down (it reconnects by itself). */
export type RealtimeStatus = 'connecting' | 'live' | 'offline'

interface Frame {
  topic: string
  event: string
  payload: Record<string, any>
  ref: string | null
  join_ref?: string | null
}

const HEARTBEAT_MS = 25_000

/**
 * A minimal Realtime client for one Postgres Changes subscription over
 * wss://<ref>.baas.arianet.app/realtime/v1/websocket (https://docs.ariaservice.net/baas/realtime),
 * speaking the channel protocol's JSON serializer (vsn 1.0.0): join, heartbeat, access token
 * renewal and reconnect with backoff.
 *
 * Delivery is at most once: changes made while the connection is down are not sent again, so
 * `onReconnect` is where the app reads the data once more.
 */
export class RealtimeSubscription<T> {
  private socket: WebSocket | null = null
  private ref = 0
  private joinRef: string | null = null
  private heartbeat: number | undefined
  private retry: number | undefined
  private attempts = 0
  private closed = false
  private everLive = false
  private unsubscribeAuth: () => void

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
    private readonly auth: Auth,
    private readonly options: {
      /** The channel's name; any name works for Postgres Changes. */
      channel: string
      schema: string
      table: string
      onChange: (change: RowChange<T>) => void
      onStatus: (status: RealtimeStatus) => void
      onReconnect: () => void
    }
  ) {
    this.unsubscribeAuth = auth.onChange((session) => {
      // A renewed token goes to the channel; an expired one would close it.
      if (session && this.joinRef) {
        this.push('access_token', { access_token: session.access_token }, this.joinRef)
      }
    })
    this.connect()
  }

  close(): void {
    this.closed = true
    this.unsubscribeAuth()
    window.clearInterval(this.heartbeat)
    window.clearTimeout(this.retry)
    this.socket?.close(1000)
    this.socket = null
  }

  private connect(): void {
    this.options.onStatus('connecting')
    const endpoint = new URL('/realtime/v1/websocket', this.url)
    endpoint.protocol = endpoint.protocol === 'http:' ? 'ws:' : 'wss:'
    // A browser's websocket carries no headers, so the key goes in the query string.
    endpoint.search = new URLSearchParams({ apikey: this.anonKey, vsn: '1.0.0' }).toString()
    const socket = new WebSocket(endpoint)
    this.socket = socket

    socket.onopen = () => {
      this.attempts = 0
      void this.join()
      this.heartbeat = window.setInterval(() => this.push('heartbeat', {}, null, 'phoenix'), HEARTBEAT_MS)
    }
    socket.onmessage = (event) => this.receive(JSON.parse(String(event.data)) as Frame)
    socket.onclose = () => {
      window.clearInterval(this.heartbeat)
      this.joinRef = null
      if (this.closed) {
        return
      }
      this.options.onStatus('offline')
      const delay = Math.min(30_000, 1000 * 2 ** this.attempts++) + Math.random() * 500
      this.retry = window.setTimeout(() => this.connect(), delay)
    }
  }

  private async join(): Promise<void> {
    const accessToken = await this.auth.accessToken()
    this.joinRef = this.nextRef()
    this.push(
      'phx_join',
      {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: '' },
          // No filter: RLS already limits every subscriber to the rows it may select.
          postgres_changes: [{ event: '*', schema: this.options.schema, table: this.options.table }],
          private: false
        },
        access_token: accessToken ?? undefined
      },
      this.joinRef,
      undefined,
      this.joinRef
    )
  }

  private receive(frame: Frame): void {
    if (frame.topic !== this.topic) {
      return
    }
    switch (frame.event) {
      case 'phx_reply':
        if (frame.ref === this.joinRef && frame.payload.status !== 'ok') {
          console.warn('Realtime join refused:', frame.payload.response?.reason)
          this.options.onStatus('offline')
        }
        break
      case 'system':
        if (frame.payload.extension === 'postgres_changes') {
          if (frame.payload.status === 'ok') {
            this.options.onStatus('live')
            if (this.everLive) {
              this.options.onReconnect()
            }
            this.everLive = true
          } else {
            console.warn('Realtime:', frame.payload.message)
            this.options.onStatus('offline')
          }
        }
        break
      case 'postgres_changes': {
        const data = frame.payload.data as { type: RowChange<T>['type']; record?: T; old_record?: Partial<T> }
        this.options.onChange({ type: data.type, record: data.record ?? null, old_record: data.old_record ?? null })
        break
      }
      case 'phx_close':
      case 'phx_error':
        // The server dropped the channel (for example an expired token): start over.
        this.socket?.close()
        break
    }
  }

  private get topic(): string {
    return `realtime:${this.options.channel}`
  }

  private nextRef(): string {
    this.ref += 1
    return String(this.ref)
  }

  private push(event: string, payload: object, joinRef: string | null, topic = this.topic, ref = this.nextRef()): void {
    if (this.socket?.readyState !== WebSocket.OPEN) {
      return
    }
    this.socket.send(JSON.stringify({ topic, event, payload, ref, join_ref: joinRef }))
  }
}
