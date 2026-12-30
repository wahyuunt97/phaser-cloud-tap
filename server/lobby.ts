type State = 'queued' | 'called' | 'playing';
type Player = { id: string; name: string; state: State; since: number; lostAt: number | null };

export type LobbyEvent = { type: 'called' | 'expired' | 'play'; id: string };

/** Who plays and who waits. The caller passes the time in, so tests need no real clock. */
export class Lobby {
  private players: Player[] = [];

  constructor(
    readonly slots = 10,
    readonly readyMs = 10_000,
    readonly lostMs = 10_000,
    readonly longestRunMs = 100_000,
  ) {}

  get playing() { return this.players.filter(p => p.state === 'playing'); }
  get queue() { return this.players.filter(p => p.state === 'queued'); }
  find(id: string) { return this.players.find(p => p.id === id); }

  join(id: string, name: string, now: number): LobbyEvent[] {
    const known = this.find(id);
    if (known) {
      known.name = name;
      known.lostAt = null;
      return known.state === 'playing' ? this.play(known, now) : [];
    }
    const player: Player = { id, name, state: 'queued', since: now, lostAt: null };
    this.players.push(player);
    return this.used() < this.slots && this.queue.length === 1 ? this.play(player, now) : [];
  }

  ready(id: string, now: number): LobbyEvent[] {
    const player = this.find(id);
    return player?.state === 'called' ? this.play(player, now) : [];
  }

  leave(id: string, now: number): LobbyEvent[] {
    this.players = this.players.filter(p => p.id !== id);
    return this.tick(now);
  }

  setConnected(id: string, connected: boolean, now: number) {
    const player = this.find(id);
    if (player) player.lostAt = connected ? null : now;
  }

  /** Frees slots nobody uses, then calls the next players in line. */
  tick(now: number): LobbyEvent[] {
    const events: LobbyEvent[] = [];
    this.players = this.players.filter(p => {
      if (p.lostAt !== null && now - p.lostAt >= this.lostMs) return false;
      if (p.state === 'playing' && now - p.since >= this.longestRunMs) return false;
      if (p.state === 'called' && now - p.since >= this.readyMs) {
        events.push({ type: 'expired', id: p.id });
        return false;
      }
      return true;
    });
    for (const p of this.queue) {
      if (this.used() >= this.slots) break;
      p.state = 'called';
      p.since = now;
      events.push({ type: 'called', id: p.id });
    }
    return events;
  }

  /** The longest wait for a place in line, if everyone ahead plays a full run. */
  waitSeconds(position: number, now: number) {
    const left = this.players
      .filter(p => p.state !== 'queued')
      .map(p => Math.max(0, p.since + this.longestRunMs - now))
      .sort((a, b) => a - b);
    const rounds = Math.floor((position - 1) / this.slots);
    return Math.ceil(((left[(position - 1) % this.slots] ?? 0) + rounds * this.longestRunMs) / 1000);
  }

  private used() { return this.players.filter(p => p.state !== 'queued').length; }

  private play(player: Player, now: number): LobbyEvent[] {
    player.state = 'playing';
    player.since = now;
    return [{ type: 'play', id: player.id }];
  }
}
