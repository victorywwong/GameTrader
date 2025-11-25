import type { Bar } from "@gametrader/types";
import { v4 as uuidv4 } from 'uuid';

// Simple in-memory storage with UUID generation
// In production, this would connect to a real database (PostgreSQL/Redis)

export interface Round {
  id: string;
  seed: string;
  asset_class: string;
  symbol: string;
  base_tf: string;
  lookback: number;
  forward_max: number;
  ohlcv_pre: Bar[];
  created_at: Date;
}

export interface Plan {
  id: string;
  round_id: string;
  side: "long" | "short";
  entry_type: "limit" | "market_next_open";
  entry_price?: number;
  stop_price: number;
  take_profit?: number;
  size: number;
  expiry_bars: number;
  created_at: Date;
}

export interface Execution {
  id: string;
  round_id: string;
  plan_id: string;
  entry_fill: number;
  exit_price: number;
  exit_reason: "tp" | "sl" | "expiry" | "invalid";
  bars_elapsed: number;
  pl: number;
  rr: number | null;
  completed_at: Date;
}

class InMemoryDB {
  private rounds = new Map<string, Round>();
  private plans = new Map<string, Plan>();
  private executions = new Map<string, Execution>();

  // Rounds
  createRound(data: Omit<Round, 'id' | 'created_at'>): Round {
    const round: Round = {
      id: uuidv4(),
      ...data,
      created_at: new Date()
    };
    this.rounds.set(round.id, round);
    return round;
  }

  getRound(id: string): Round | undefined {
    return this.rounds.get(id);
  }

  updateRound(id: string, data: Partial<Round>): Round | undefined {
    const existing = this.rounds.get(id);
    if (existing) {
      const updated = { ...existing, ...data };
      this.rounds.set(id, updated);
      return updated;
    }
    return undefined;
  }

  // Plans
  createPlan(data: Omit<Plan, 'id' | 'created_at'>): Plan {
    const plan: Plan = {
      id: uuidv4(),
      ...data,
      created_at: new Date()
    };
    this.plans.set(plan.id, plan);
    return plan;
  }

  getPlan(id: string): Plan | undefined {
    return this.plans.get(id);
  }

  getPlansByRound(roundId: string): Plan[] {
    return Array.from(this.plans.values()).filter(plan => plan.round_id === roundId);
  }

  // Executions
  createExecution(data: Omit<Execution, 'id' | 'completed_at'>): Execution {
    const execution: Execution = {
      id: uuidv4(),
      ...data,
      completed_at: new Date()
    };
    this.executions.set(execution.id, execution);
    return execution;
  }

  getExecution(id: string): Execution | undefined {
    return this.executions.get(id);
  }

  getExecutionByRound(roundId: string): Execution | undefined {
    return Array.from(this.executions.values()).find(exec => exec.round_id === roundId);
  }

  // Cleanup for testing purposes
  clearAll() {
    this.rounds.clear();
    this.plans.clear();
    this.executions.clear();
  }
}

export const db = new InMemoryDB();