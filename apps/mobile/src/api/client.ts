import { Platform } from 'react-native';

export type Bar = { time: number; open: number; high: number; low: number; close: number; volume?: number };

const ANDROID_LOCALHOST = 'http://10.0.2.2:4000';
const IOS_WEB_LOCALHOST = 'http://localhost:4000';

const BASE_URL = Platform.OS === 'android' ? ANDROID_LOCALHOST : IOS_WEB_LOCALHOST;

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`HTTP ${res.status}: ${t}`);
  }
  return res.json();
}

export async function createRound() {
  const body = {
    universe: ['crypto'],
    view_tfs: ['1m'],
    lookback: 150,
    forward_max: 300
  };
  const res = await fetch(`${BASE_URL}/round/new`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return j<{ ok: true; data: { round_id: string; ohlcv_pre: Bar[] } }>(res);
}

export type PlanInput = {
  side: 'long' | 'short';
  entry_type: 'limit' | 'market_next_open';
  entry_price?: number;
  stop_price: number;
  take_profit?: number;
  size: number;
  expiry_bars: number;
};

export async function planRound(round_id: string, plan: PlanInput) {
  const body = { round_id, ...plan } as const;
  const res = await fetch(`${BASE_URL}/round/plan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return j<{ ok: true; data: { plan_id: string } }>(res);
}

export async function playRound(round_id: string, plan_id: string) {
  const body = { round_id, plan_id };
  const res = await fetch(`${BASE_URL}/round/play`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return j<{ ok: true; data: { revealed_bars: Bar[]; execution: any } }>(res);
}

export { BASE_URL };
