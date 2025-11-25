import React, { useEffect, useState } from 'react';
import { SafeAreaView, View, Text, StatusBar, StyleSheet, Button, Platform, ActivityIndicator, Alert } from 'react-native';
import ChartView from './src/chart/ChartView';
import { createRound, planRound, playRound, type Bar, BASE_URL, type PlanInput } from './src/api/client';
import Controls, { type PlanState, type Mode } from './src/components/Controls';

export default function App() {
  const [loading, setLoading] = useState(false);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [bars, setBars] = useState<Bar[]>([]);
  const [result, setResult] = useState<any>(null);
  const [plan, setPlanState] = useState<PlanState>({ side: 'long', entry_type: 'market_next_open', stop_price: 0, size: 1, expiry_bars: 100 });
  const [mode, setMode] = useState<Mode>(null);

  async function startRound() {
    try {
      setLoading(true);
      setResult(null);
      const r = await createRound();
      setRoundId(r.data.round_id);
      setBars(r.data.ohlcv_pre);
      // initialize plan defaults around last price
      const last = r.data.ohlcv_pre[r.data.ohlcv_pre.length - 1];
      setPlanState((p) => ({ ...p, stop_price: Number((last.close * 0.99).toFixed(2)), take_profit: Number((last.close * 1.01).toFixed(2)), entry_price: Number(last.close.toFixed(2)) }));
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to create round');
    } finally {
      setLoading(false);
    }
  }

  async function reveal() {
    if (!roundId || bars.length === 0) return;
    try {
      setLoading(true);
      // validate plan
      if (plan.entry_type === 'limit' && (plan.entry_price == null || Number.isNaN(plan.entry_price))) throw new Error('Entry price required for limit');
      const p = await planRound(roundId, plan as PlanInput);
      const play = await playRound(roundId, p.data.plan_id);
      setBars([...bars, ...play.data.revealed_bars]);
      setResult(play.data.execution);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to reveal');
    } finally {
      setLoading(false);
    }
  }

  function setPlan(update: Partial<PlanState>) { setPlanState((prev) => ({ ...prev, ...update })); }

  function handleClickPrice(price: number) {
    if (!mode) return;
    if (mode === 'entry') setPlan({ entry_price: Number(price.toFixed(2)), entry_type: 'limit' });
    if (mode === 'stop') setPlan({ stop_price: Number(price.toFixed(2)) });
    if (mode === 'tp') setPlan({ take_profit: Number(price.toFixed(2)) });
  }

  useEffect(() => {
    startRound();
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle={Platform.OS === 'ios' ? 'dark-content' : 'light-content'} />
      <View style={styles.container}>
        <Text style={styles.title}>Blind Chart Trader</Text>
        <Text style={styles.subtitle}>API: {BASE_URL}</Text>
        <View style={styles.chart}>
          {bars.length ? (
            <ChartView
              bars={bars}
              lines={{ entry: plan.entry_type === 'limit' ? plan.entry_price : undefined, stop: plan.stop_price, tp: plan.take_profit }}
              mode={mode}
              onClickPrice={handleClickPrice}
            />
          ) : (
            <View style={styles.card}><Text style={{color:'#e8eaed'}}>Loading chart…</Text></View>
          )}
        </View>
        <View style={styles.controls}>
          <Controls plan={plan} setPlan={setPlan} mode={mode} setMode={setMode} onReveal={reveal} disabled={loading || !roundId} />
          <View style={styles.row}>
            <Button title="New Round" onPress={startRound} disabled={loading} />
          </View>
        </View>
        {loading && <ActivityIndicator color="#26a69a" />}
        {result && (
          <View style={styles.result}>
            <Text style={styles.resultText}>Result: {result.exit_reason.toUpperCase()} | P/L {result.pl.toFixed(2)}</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b0c10' },
  container: { flex: 1, gap: 12, padding: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#fff' },
  subtitle: { fontSize: 14, color: '#9aa0a6' },
  chart: { flex: 1, minHeight: 200 },
  card: { flex: 1, backgroundColor: '#1f2024', borderRadius: 8, padding: 12, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  result: { padding: 8, backgroundColor: '#1b5e20', borderRadius: 6 },
  resultText: { color: '#e8eaed' }
});
