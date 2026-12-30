import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Score } from '../shared/protocol.ts';

/** Scores live in one local file, one JSON line per run, so the board works offline and survives a restart. */
export class Scores {
  private all: Score[] = [];

  constructor(private readonly file: string) {
    if (existsSync(file)) {
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        try { if (line) this.all.push(JSON.parse(line)); } catch { console.warn('Skipped a damaged score line'); }
      }
    }
    mkdirSync(dirname(file), { recursive: true });
  }

  add(score: Score) {
    this.all.push(score);
    appendFileSync(this.file, JSON.stringify(score) + '\n');
  }

  today(now = Date.now()) {
    const start = new Date(now).setHours(0, 0, 0, 0);
    return this.all.filter(s => s.at >= start).sort((a, b) => b.score - a.score || a.at - b.at);
  }
}
