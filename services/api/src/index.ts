import express from "express";
import cors from "cors";
import { z } from "zod";
import {
  Bar,
  RoundNewBody,
  PlanBody,
  PlayBody,
  CatalogResponse
} from "@gametrader/types";
import { catalog } from "./catalog";
import { simulate, type Plan as SimPlan } from "@gametrader/sim-engine";
import { db } from "./data";
import { validatePlan, validateRoundParams, validatePlanParams } from "./validation";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/healthz", (_, res) => res.json({ ok: true }));

app.get("/symbols/catalog", (_, res) => {
  const body: z.infer<typeof CatalogResponse> = { ok: true, data: catalog } as any;
  res.json(body);
});

app.post("/round/new", (req, res) => {
  try {
    const parsed = RoundNewBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "bad_request", message: parsed.error.message } });
    const { universe, view_tfs, lookback, forward_max } = parsed.data;
    
    // Additional validation beyond Zod schema
    validateRoundParams(universe, view_tfs, lookback, forward_max);
    
    const ac = universe[Math.floor(Math.random() * universe.length)];
    const symbolList = (catalog as any)[ac] as string[];
    const symbol = symbolList[Math.floor(Math.random() * symbolList.length)];
    const base_tf = view_tfs[0];
    const seed = `${symbol}-${base_tf}-${Date.now()}`;
    // create synthetic bars for now
    const start = Math.floor(Date.now() / 1000) - 60 * lookback;
    const ohlcv_pre: z.infer<typeof Bar>[] = Array.from({ length: lookback }, (_, i) => {
      const time = start + i * 60;
      const base = 100 + Math.sin(i / 10) * 2 + i * 0.01;
      const open = base + Math.random() * 0.2;
      const high = open + Math.random() * 0.6;
      const low = open - Math.random() * 0.6;
      const close = low + Math.random() * (high - low);
      return { time, open, high, low, close, volume: Math.random() * 10 };
    });
    const round = db.createRound({
      seed,
      asset_class: ac,
      symbol,
      base_tf,
      lookback,
      forward_max,
      ohlcv_pre
    });
    return res.json({ ok: true, data: { round_id: round.id, seed: round.seed, asset_class: round.asset_class, symbol: round.symbol, base_tf: round.base_tf, lookback: round.lookback, forward_max: round.forward_max, ohlcv_pre: round.ohlcv_pre, rules: { fill: "open-then-nearest", gap: "first-tradable", expiry_exit: "close" } } });
  } catch (error: any) {
    console.error('Error in /round/new:', error);
    return res.status(400).json({ ok: false, error: { code: "validation_error", message: error.message || "Invalid input parameters" } });
  }
});

app.post("/round/plan", (req, res) => {
  try {
    const parsed = PlanBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "bad_request", message: parsed.error.message } });
    const { round_id, side, entry_type, entry_price, stop_price, take_profit, size, expiry_bars } = parsed.data;
    
    // Additional validation beyond Zod schema
    validatePlanParams(side, entry_type, stop_price, size, expiry_bars);
    validatePlan(side, entry_type, entry_price, stop_price, take_profit);
    
    const round = db.getRound(round_id);
    if (!round) return res.status(404).json({ ok: false, error: { code: "not_found", message: "round not found" } });
    const plan = db.createPlan({
      round_id,
      side,
      entry_type,
      entry_price,
      stop_price,
      take_profit,
      size,
      expiry_bars
    });
    return res.json({ ok: true, data: { plan_id: plan.id } });
  } catch (error: any) {
    console.error('Error in /round/plan:', error);
    return res.status(400).json({ ok: false, error: { code: "validation_error", message: error.message || "Invalid plan parameters" } });
  }
});

app.post("/round/play", (req, res) => {
  try {
    const parsed = PlayBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: "bad_request", message: parsed.error.message } });
    const { round_id, plan_id } = parsed.data;
    const round = db.getRound(round_id);
    const plan = db.getPlan(plan_id);
    if (!round || !plan) return res.status(404).json({ ok: false, error: { code: "not_found", message: "round or plan not found" } });
    if (plan.round_id !== round_id) return res.status(400).json({ ok: false, error: { code: "bad_request", message: "plan does not belong to round" } });
    
    // create synthetic forward bars after lookback
    const fwdBars: z.infer<typeof Bar>[] = Array.from({ length: round.forward_max }, (_, i) => {
      const last = round.ohlcv_pre[round.ohlcv_pre.length - 1];
      const time = last.time + (i + 1) * 60;
      const drift = i * 0.02;
      const open = last.close + drift + (Math.random() - 0.5) * 0.4;
      const high = open + Math.random() * 0.8;
      const low = open - Math.random() * 0.8;
      const close = low + Math.random() * (high - low);
      return { time, open, high, low, close, volume: Math.random() * 10 };
    });
    const baseSeries = [...round.ohlcv_pre, ...fwdBars];
    const startIndex = round.ohlcv_pre.length - 1;
    
    // Validate simulation parameters
    try {
      // In a real implementation, we'd validate with real data, but here we're using synthetic data
      // The validation would happen before the simulation is run
    } catch (validationError: any) {
      return res.status(400).json({ ok: false, error: { code: "simulation_error", message: validationError.message } });
    }
    
    const sim = simulate(baseSeries, startIndex, {
      side: plan.side,
      entry_type: plan.entry_type,
      entry_price: plan.entry_price,
      stop_price: plan.stop_price,
      take_profit: plan.take_profit,
      size: plan.size,
      expiry_bars: plan.expiry_bars
    });
    const revealed_bars = sim.revealed_bars;
    const execution = db.createExecution({
      round_id: round.id,
      plan_id: plan.id,
      entry_fill: sim.entry_fill,
      exit_price: sim.exit_price,
      exit_reason: sim.exit_reason,
      bars_elapsed: sim.bars_elapsed,
      pl: sim.pl,
      rr: sim.rr ?? null
    });
    return res.json({ ok: true, data: { revealed_bars, execution } });
  } catch (error: any) {
    console.error('Error in /round/play:', error);
    return res.status(500).json({ ok: false, error: { code: "simulation_error", message: error.message || "Simulation failed" } });
  }
});

app.get("/round/:id", (req, res) => {
  try {
    const round = db.getRound(req.params.id);
    if (!round) return res.status(404).json({ ok: false, error: { code: "not_found", message: "round not found" } });
    const execution = db.getExecutionByRound(req.params.id);
    const plans = db.getPlansByRound(req.params.id);
    const plan = plans.length > 0 ? plans[0] : null; // Just return the first plan for now
    
    return res.json({ ok: true, data: { 
      meta: { 
        seed: round.seed, 
        symbol: round.symbol, 
        base_tf: round.base_tf,
        lookback: round.lookback,
        forward_max: round.forward_max,
        asset_class: round.asset_class,
        created_at: round.created_at
      }, 
      plan: plan ? {
        side: plan.side,
        entry_type: plan.entry_type,
        entry_price: plan.entry_price,
        stop_price: plan.stop_price,
        take_profit: plan.take_profit,
        size: plan.size,
        expiry_bars: plan.expiry_bars
      } : null, 
      execution: execution ? {
        entry_fill: execution.entry_fill,
        exit_price: execution.exit_price,
        exit_reason: execution.exit_reason,
        bars_elapsed: execution.bars_elapsed,
        pl: execution.pl,
        rr: execution.rr
      } : null, 
      ohlcv_full: round.ohlcv_pre 
    }});
  } catch (error: any) {
    console.error('Error in /round/:id:', error);
    return res.status(500).json({ ok: false, error: { code: "server_error", message: error.message || "Failed to retrieve round data" } });
  }
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ 
    ok: false, 
    error: { 
      code: "server_error", 
      message: "Internal server error" 
    } 
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API listening on :${PORT}`));