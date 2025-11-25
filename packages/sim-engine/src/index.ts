import type { Bar } from "@gametrader/types";

export type Side = "long" | "short";
export type EntryType = "limit" | "market_next_open";

export interface Plan {
  side: Side;
  entry_type: EntryType;
  entry_price?: number;
  stop_price: number;
  take_profit?: number;
  size: number; // positive magnitude; sign implied by side
  expiry_bars: number;
}

export interface SimulationResult {
  revealed_bars: Bar[];
  entry_fill: number;
  exit_price: number;
  exit_reason: "tp" | "sl" | "expiry" | "invalid";
  bars_elapsed: number;
  pl: number;
  rr?: number | null;
}

export function aggregate(base: Bar[], ratio: number): Bar[] {
  if (ratio <= 1) return base.slice();
  const out: Bar[] = [];
  for (let i = 0; i + ratio - 1 < base.length; i += ratio) {
    const group = base.slice(i, i + ratio);
    const open = group[0].open;
    const close = group[group.length - 1].close;
    let high = -Infinity;
    let low = Infinity;
    let volume = 0;
    for (const b of group) {
      if (b.high > high) high = b.high;
      if (b.low < low) low = b.low;
      volume += b.volume ?? 0;
    }
    out.push({ time: group[0].time, open, high, low, close, volume });
  }
  return out;
}

export function simulate(base: Bar[], startIndex: number, plan: Plan): SimulationResult {
  // Minimal deterministic stub consistent with spec; replace with full logic later.
  // Entry fill
  let entryIndex = -1;
  let entryFill = NaN;
  const dir = plan.side === "long" ? 1 : -1;

  for (let i = startIndex + 1; i < base.length; i++) {
    const b = base[i];
    if (plan.entry_type === "market_next_open") {
      entryIndex = i;
      entryFill = b.open;
      break;
    } else if (plan.entry_type === "limit" && plan.entry_price !== undefined) {
      if (b.low <= plan.entry_price && plan.entry_price <= b.high) {
        entryIndex = i;
        // Gap through handling: conservatively fill at open if open crosses beyond level
        if (dir === 1 && b.open > plan.entry_price) entryFill = b.open; // gap up past limit long
        else if (dir === -1 && b.open < plan.entry_price) entryFill = b.open; // gap down past limit short
        else entryFill = plan.entry_price;
        break;
      }
      // gap through: fill at open when price crosses without touching exact level
      if (dir === 1 && b.open > (plan.entry_price as number)) {
        entryIndex = i;
        entryFill = b.open;
        break;
      }
      if (dir === -1 && b.open < (plan.entry_price as number)) {
        entryIndex = i;
        entryFill = b.open;
        break;
      }
    }
  }

  if (entryIndex === -1 || Number.isNaN(entryFill)) {
    // no fill within forward window
    return {
      revealed_bars: base.slice(startIndex + 1, Math.min(base.length, startIndex + 2)),
      entry_fill: NaN,
      exit_price: base[Math.min(base.length - 1, startIndex + 1)].close,
      exit_reason: "invalid",
      bars_elapsed: 1,
      pl: 0,
      rr: null
    };
  }

  // After entry, check SL/TP and expiry deterministically
  let exitIndex = entryIndex;
  let exitReason: "tp" | "sl" | "expiry" = "expiry";
  const maxIndex = Math.min(base.length - 1, entryIndex + plan.expiry_bars);

  for (let i = entryIndex; i <= maxIndex; i++) {
    const b = base[i];
    // both-hit rule: closest to open first
    const sl = plan.stop_price;
    const tp = plan.take_profit;
    const opened = b.open;
    if (tp !== undefined) {
      const distTp = Math.abs(tp - opened);
      const distSl = Math.abs(sl - opened);
      const first = distTp < distSl ? "tp" : distSl < distTp ? "sl" : (dir === 1 ? (tp >= opened ? "tp" : "sl") : (tp <= opened ? "tp" : "sl"));
      const check = (which: "tp" | "sl") =>
        which === "tp"
          ? dir === 1 ? b.high >= (tp as number) : b.low <= (tp as number)
          : dir === 1 ? b.low <= sl : b.high >= sl;
      if (check(first)) {
        exitIndex = i;
        exitReason = first;
        break;
      }
      const other = first === "tp" ? "sl" : "tp";
      if (check(other)) {
        exitIndex = i;
        exitReason = other;
        break;
      }
    } else {
      // Only SL or expiry
      const hitSl = dir === 1 ? b.low <= sl : b.high >= sl;
      if (hitSl) {
        exitIndex = i;
        exitReason = "sl";
        break;
      }
    }
    if (i === maxIndex) {
      exitIndex = i;
      exitReason = "expiry";
      break;
    }
  }

  const exitPrice = exitReason === "tp" ? (plan.take_profit as number)
    : exitReason === "sl" ? plan.stop_price
    : base[exitIndex].close;

  const signed = plan.size * (dir === 1 ? 1 : -1);
  const pl = (exitPrice - entryFill) * signed;
  const rr = plan.take_profit ? Math.abs((plan.take_profit - entryFill) / (entryFill - plan.stop_price)) : null;
  const revealed_bars = base.slice(startIndex + 1, exitIndex + 1);

  return {
    revealed_bars,
    entry_fill: entryFill,
    exit_price: exitPrice,
    exit_reason: exitReason,
    bars_elapsed: exitIndex - entryIndex + 1,
    pl,
    rr
  };
}
