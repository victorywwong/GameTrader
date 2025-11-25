import { z } from "zod";

export const UniverseEnum = z.enum(["equities", "indices", "forex", "crypto"]);
export const TfEnum = z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]);

export const Bar = z.object({
  time: z.number().int(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number().optional().default(0)
});
export type Bar = z.infer<typeof Bar>;

export const RoundNewBody = z.object({
  universe: z.array(UniverseEnum).min(1),
  view_tfs: z.array(TfEnum).min(1),
  lookback: z.number().int().positive().default(150),
  forward_max: z.number().int().positive().default(300)
});
export type RoundNewBody = z.infer<typeof RoundNewBody>;

export const RoundNewResponse = z.object({
  ok: z.literal(true),
  data: z.object({
    round_id: z.string(),
    seed: z.string(),
    asset_class: UniverseEnum,
    symbol: z.string(),
    base_tf: TfEnum,
    lookback: z.number().int(),
    forward_max: z.number().int(),
    ohlcv_pre: z.array(Bar),
    rules: z.object({
      fill: z.string(),
      gap: z.string(),
      expiry_exit: z.string()
    })
  })
});

export const PlanBody = z.object({
  round_id: z.string(),
  side: z.enum(["long", "short"]),
  entry_type: z.enum(["limit", "market_next_open"]),
  entry_price: z.number().optional(),
  stop_price: z.number(),
  take_profit: z.number().optional(),
  size: z.number().positive(),
  expiry_bars: z.number().int().positive()
});
export type PlanBody = z.infer<typeof PlanBody>;

export const PlanResponse = z.object({ ok: z.literal(true), data: z.object({ plan_id: z.string() }) });

export const PlayBody = z.object({ round_id: z.string(), plan_id: z.string() });
export type PlayBody = z.infer<typeof PlayBody>;

export const Execution = z.object({
  entry_fill: z.number(),
  exit_price: z.number(),
  exit_reason: z.enum(["tp", "sl", "expiry", "invalid"]),
  bars_elapsed: z.number().int(),
  pl: z.number(),
  rr: z.number().nullable().optional()
});
export type Execution = z.infer<typeof Execution>;

export const PlayResponse = z.object({
  ok: z.literal(true),
  data: z.object({ revealed_bars: z.array(Bar), execution: Execution })
});

export const RoundGetResponse = z.object({
  ok: z.literal(true),
  data: z.object({
    meta: z.record(z.any()).optional(),
    plan: z.record(z.any()).optional(),
    execution: Execution.optional(),
    ohlcv_full: z.array(Bar).optional()
  })
});

export const CatalogResponse = z.object({
  ok: z.literal(true),
  data: z.object({
    equities: z.array(z.string()).optional(),
    indices: z.array(z.string()).optional(),
    forex: z.array(z.string()).optional(),
    crypto: z.array(z.string()).optional()
  })
});

export type ApiOk<T> = { ok: true; data: T };
export type ApiErr = { ok: false; error: { code: string; message: string } };
