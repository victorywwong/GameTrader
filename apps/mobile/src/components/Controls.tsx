import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TextInput, Button, Pressable } from 'react-native';

export type Mode = 'entry' | 'stop' | 'tp' | null;

export type PlanState = {
  side: 'long' | 'short';
  entry_type: 'limit' | 'market_next_open';
  entry_price?: number;
  stop_price: number;
  take_profit?: number;
  size: number;
  expiry_bars: number;
};

export function Controls(props: {
  plan: PlanState;
  setPlan: (p: Partial<PlanState>) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  onReveal: () => void;
  disabled?: boolean;
}) {
  const { plan, setPlan, mode, setMode, onReveal, disabled } = props;
  const valid = useMemo(() => {
    if (plan.entry_type === 'limit' && (plan.entry_price == null || Number.isNaN(plan.entry_price))) return false;
    if (!plan.stop_price || !plan.size || !plan.expiry_bars) return false;
    if (plan.side === 'long' && plan.entry_type === 'limit' && plan.entry_price != null) {
      if (!(plan.stop_price < plan.entry_price)) return false;
      if (plan.take_profit != null && !(plan.take_profit > plan.entry_price)) return false;
    }
    if (plan.side === 'short' && plan.entry_type === 'limit' && plan.entry_price != null) {
      if (!(plan.stop_price > plan.entry_price)) return false;
      if (plan.take_profit != null && !(plan.take_profit < plan.entry_price)) return false;
    }
    return true;
  }, [plan]);

  const btn = (label: string, active: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} style={[styles.btn, active && styles.btnActive]}>
      <Text style={[styles.btnText, active && styles.btnTextActive]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <Text style={styles.section}>Side</Text>
      <View style={styles.row}>
        {btn('Long', plan.side === 'long', () => setPlan({ side: 'long' }))}
        {btn('Short', plan.side === 'short', () => setPlan({ side: 'short' }))}
      </View>

      <Text style={styles.section}>Entry</Text>
      <View style={styles.row}>
        {btn('Market next open', plan.entry_type === 'market_next_open', () => setPlan({ entry_type: 'market_next_open' }))}
        {btn('Limit', plan.entry_type === 'limit', () => setPlan({ entry_type: 'limit' }))}
      </View>

      <View style={styles.rowWrap}>
        <LabeledInput
          label="Entry"
          value={plan.entry_price?.toString() ?? ''}
          onChange={(v) => setPlan({ entry_price: v === '' ? undefined : Number(v) })}
          disabled={plan.entry_type !== 'limit'}
        />
        <LabeledInput label="Stop" value={plan.stop_price.toString()} onChange={(v) => setPlan({ stop_price: Number(v) })} />
        <LabeledInput label="TP (opt)" value={plan.take_profit?.toString() ?? ''} onChange={(v) => setPlan({ take_profit: v === '' ? undefined : Number(v) })} />
      </View>
      <View style={styles.rowWrap}>
        <LabeledInput label="Size" value={plan.size.toString()} onChange={(v) => setPlan({ size: Number(v) })} />
        <LabeledInput label="Expiry bars" value={plan.expiry_bars.toString()} onChange={(v) => setPlan({ expiry_bars: Number(v) })} />
      </View>

      <Text style={styles.section}>Pick on chart</Text>
      <View style={styles.row}>
        {btn('Pick Entry', mode === 'entry', () => setMode(mode === 'entry' ? null : 'entry'))}
        {btn('Pick Stop', mode === 'stop', () => setMode(mode === 'stop' ? null : 'stop'))}
        {btn('Pick TP', mode === 'tp', () => setMode(mode === 'tp' ? null : 'tp'))}
      </View>

      <View style={styles.revealRow}>
        <Button title="Reveal" onPress={onReveal} disabled={!valid || disabled} />
      </View>
    </View>
  );
}

function LabeledInput({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <View style={styles.inputBlock}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, disabled && styles.inputDisabled]}
        keyboardType="decimal-pad"
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        placeholder="0.00"
        placeholderTextColor="#6b7280"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  section: { color: '#e8eaed', fontWeight: '600', marginTop: 4 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowWrap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { paddingVertical: 6, paddingHorizontal: 10, borderWidth: 1, borderColor: '#3c4043', borderRadius: 6, backgroundColor: '#1f2024' },
  btnActive: { borderColor: '#26a69a', backgroundColor: '#163c38' },
  btnText: { color: '#e8eaed' },
  btnTextActive: { color: '#a7ffeb' },
  inputBlock: { width: 120 },
  label: { color: '#9aa0a6', marginBottom: 4 },
  input: { backgroundColor: '#1f2024', color: '#e8eaed', padding: 8, borderRadius: 6, borderWidth: 1, borderColor: '#3c4043' },
  inputDisabled: { opacity: 0.6 },
  revealRow: { marginTop: 8 }
});

export default Controls;
