/**
 * Our own ability between the press and the host's word of it, for the three that carry us along (sim/lands.ts CARRIES): they are shown at once, so here it has to be known as well as at the host's whether there is anything to show.
 * Until the host's own times have come back, ours hold: when it is ready again, and until when one can trade places with the copy. That way a second press, or a third, is judged by what we have done and not by what we have last been told.
 * A press that comes a moment too early waits here, until the host would find it ready too. Everything in seconds of the night; `now` is always the moment at which the host hears us.
 */
import { CAST, restOf } from '../sim/casts';
import { leftBehind } from '../sim/lands';
import type { SwarmHero, SwarmState } from '../types';

/** the line is never quite even: so much sooner or later than reckoned the host may hear a word. Nothing is foretold that hangs on less. */ export const SLACK = 0.1;
/** no word of it for so many ms: then it was lost on the way, or nobody was listening */ const GIVEN_UP = 2500;
type Place = { x: number; z: number };
export type Verdict = 'go' | 'back' | 'wait' | 'no' | 'nothing';

export class Press {
  /** the host's last word */ private readonly told = { at: 0, max: 0, again: 0 };
  /** the ability has gone off here: what the host said before that, and what holds from then on */ private first: { was: number; at: number; max: number; again: number } | null = null;
  /** traded back here, and the host still offers it */ private back = false; private till = 0; /** where we stood when it went off */ private place: Place | null = null;
  forget(): void { this.first = null; this.back = false; this.place = null; }
  /** what becomes of a press that the host hears at `now` */
  judge(h: SwarmHero, now: number): Verdict {
    if (h.againAt > now) { const since = now - (h.aAt - h.aMax); return since < CAST.again ? 'nothing' : since < CAST.again + SLACK ? 'wait' : h.againAt - now < SLACK ? 'nothing' : 'back'; }
    const left = h.aAt - now; return left <= 0 ? 'go' : left <= CAST.early + SLACK ? 'wait' : 'no';
  }
  /** `lasts`: for so long one can trade back, 0 = never */
  went(h: SwarmHero, now: number, clock: number, from: Place, lasts: number): void { const max = restOf(h); this.first = { was: this.told.at, at: now + max, max, again: lasts > 0 ? now + lasts : 0 }; this.back = false; this.till = clock + GIVEN_UP; this.place = { x: from.x, z: from.z }; this.hold(h, clock); }
  /** where trading back leads to: where we stood by our own reckoning, or where the copy has been seen since */
  home(s: SwarmState, h: SwarmHero): Place | null { return this.place ?? leftBehind(s, h); }
  traded(h: SwarmHero, clock: number): void { if (this.first) this.first.again = 0; this.back = true; this.till = clock + GIVEN_UP; this.hold(h, clock); }
  /** the host has spoken of us: `h` is as he says */
  heard(h: SwarmHero, clock: number): void { const t = this.told; t.at = h.aAt; t.max = h.aMax; t.again = h.againAt; this.hold(h, clock); }
  /** our times on top of his, as long as he does not know better */
  hold(h: SwarmHero, clock: number): void {
    const t = this.told; if (clock > this.till) { this.first = null; this.back = false; } if (this.first && Math.abs(t.at - this.first.was) > 0.05) this.first = null; const f = this.first; if (!f && t.again <= 0) this.back = false;
    h.aAt = f ? f.at : t.at; h.aMax = f ? f.max : t.max; h.againAt = f ? f.again : this.back ? 0 : t.again;
  }
  /** the host has said no after all */ refused(h: SwarmHero, clock: number): void { this.first = null; this.back = false; this.hold(h, clock); }
}
