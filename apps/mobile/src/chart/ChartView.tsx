import React, { useMemo, useRef, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import type { Bar } from '../api/client';

type Props = {
  bars: Bar[];
  lines?: { entry?: number; stop?: number; tp?: number };
  mode?: 'entry' | 'stop' | 'tp' | null;
  onClickPrice?: (price: number) => void;
};

const html = `
<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
    <style>
      html, body, #c { margin: 0; padding: 0; height: 100%; background: #0b0c10; }
    </style>
  </head>
  <body>
    <div id="c"></div>
    <script src="https://unpkg.com/lightweight-charts@4.1.0/dist/lightweight-charts.standalone.production.js"></script>
    <script>
      const chart = LightweightCharts.createChart(document.getElementById('c'), { layout: { background: { color: '#0b0c10' }, textColor: '#e8eaed' }, timeScale: { rightOffset: 1, fixLeftEdge: true }, rightPriceScale: { borderVisible: false }, grid: { vertLines: { color: 'rgba(255,255,255,0.05)' }, horzLines: { color: 'rgba(255,255,255,0.05)' } } });
      const series = chart.addCandlestickSeries({ upColor: '#26a69a', downColor: '#ef5350', borderVisible: false, wickUpColor: '#26a69a', wickDownColor: '#ef5350' });
      let priceLines = { entry: null, stop: null, tp: null };
      function fromBars(bars) {
        return bars.map(b => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }));
      }
      function setLines(lines) {
        const mk = (title, price, color) => ({ price, color, lineWidth: 2, title, axisLabelVisible: true, lineStyle: 1 });
        if (lines.entry != null) {
          priceLines.entry?.applyOptions?.({ price: lines.entry });
          if (!priceLines.entry) priceLines.entry = series.createPriceLine(mk('Entry', lines.entry, '#42a5f5'));
        }
        if (lines.stop != null) {
          priceLines.stop?.applyOptions?.({ price: lines.stop });
          if (!priceLines.stop) priceLines.stop = series.createPriceLine(mk('Stop', lines.stop, '#ef5350'));
        }
        if (lines.tp != null) {
          priceLines.tp?.applyOptions?.({ price: lines.tp });
          if (!priceLines.tp) priceLines.tp = series.createPriceLine(mk('TP', lines.tp, '#26a69a'));
        }
      }
      function clampRightEdge() {
        const timeRange = series?.priceScale()?.height();
        // simple placeholder; real clamp is managed by not sending future bars
      }
      window.document.addEventListener('message', (ev) => {
        try { const msg = JSON.parse(ev.data); handle(msg); } catch (e) {}
      });
      let clickMode = null; // 'entry' | 'stop' | 'tp' | null
      chart.subscribeClick((param) => {
        if (!param?.point) return;
        const price = series.coordinateToPrice(param.point.y);
        if (price == null) return;
        if (clickMode) {
          if (clickMode === 'entry') setLines({ entry: price });
          if (clickMode === 'stop') setLines({ stop: price });
          if (clickMode === 'tp') setLines({ tp: price });
        }
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clicked', payload: { price } }));
      });
      function handle(msg) {
        if (msg.type === 'init') {
          series.setData(fromBars(msg.payload.bars));
          chart.timeScale().fitContent();
          if (msg.payload.lines) setLines(msg.payload.lines);
        } else if (msg.type === 'append') {
          for (const b of msg.payload.bars) series.update({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
        } else if (msg.type === 'setLines') {
          setLines(msg.payload.lines || {});
        } else if (msg.type === 'setMode') {
          clickMode = msg.payload.mode || null;
        }
      }
      setTimeout(() => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' })), 0);
    </script>
  </body>
  </html>
`;

export function ChartView({ bars, lines, mode, onClickPrice }: Props) {
  const webRef = useRef<WebView>(null);
  const source = useMemo(() => ({ html }), []);

  useEffect(() => {
    if (!bars?.length) return;
    const msg = JSON.stringify({ type: 'init', payload: { bars, lines } });
    webRef.current?.postMessage(msg);
  }, [bars]);

  useEffect(() => {
    if (!lines) return;
    const msg = JSON.stringify({ type: 'setLines', payload: { lines } });
    webRef.current?.postMessage(msg);
  }, [lines]);

  useEffect(() => {
    const msg = JSON.stringify({ type: 'setMode', payload: { mode } });
    webRef.current?.postMessage(msg);
  }, [mode]);

  function onMessage(ev: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(ev.nativeEvent.data);
      if (msg.type === 'clicked' && onClickPrice) onClickPrice(msg.payload.price);
    } catch {}
  }

  return (
    <View style={styles.root}>
      <WebView ref={webRef} onMessage={onMessage} originWhitelist={["*"]} source={source} style={styles.web} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 }, web: { flex: 1, backgroundColor: '#0b0c10' } });

export default ChartView;
