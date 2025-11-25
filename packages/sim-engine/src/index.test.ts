import { describe, it, expect } from 'vitest';
import { simulate, aggregate } from './index';
import type { Bar } from '@gametrader/types';
import type { Plan } from './index';

describe('Simulation Engine', () => {
  describe('aggregate', () => {
    it('should return original array if ratio is <= 1', () => {
      const base: Bar[] = [
        { time: 1, open: 100, high: 105, low: 95, close: 102, volume: 1000 },
        { time: 2, open: 102, high: 107, low: 100, close: 104, volume: 1200 }
      ];
      
      expect(aggregate(base, 1)).toEqual(base);
      expect(aggregate(base, 0.5)).toEqual(base);
    });

    it('should aggregate 2 bars into 1 bar correctly', () => {
      const base: Bar[] = [
        { time: 1, open: 100, high: 105, low: 95, close: 102, volume: 1000 },
        { time: 2, open: 102, high: 107, low: 100, close: 104, volume: 1200 },
        { time: 3, open: 104, high: 109, low: 101, close: 106, volume: 800 }
      ];
      
      const result = aggregate(base, 2);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        time: 1, // First bar's time
        open: 100, // First bar's open
        high: 107, // Max of both bars' highs
        low: 95,   // Min of both bars' lows
        close: 104, // Second bar's close
        volume: 2200 // Sum of both bars' volumes
      });
    });
  });

  describe('simulate', () => {
    const baseBars: Bar[] = [
      { time: 1, open: 100, high: 105, low: 95, close: 102, volume: 1000 },
      { time: 2, open: 102, high: 107, low: 100, close: 104, volume: 1200 },
      { time: 3, open: 104, high: 109, low: 101, close: 106, volume: 800 },
      { time: 4, open: 106, high: 111, low: 103, close: 108, volume: 900 },
      { time: 5, open: 108, high: 113, low: 105, close: 110, volume: 1100 }
    ];

    it('should handle market next open entry', () => {
      const plan: Plan = {
        side: 'long',
        entry_type: 'market_next_open',
        stop_price: 95,
        size: 1,
        expiry_bars: 10
      };
      
      const result = simulate(baseBars, 0, plan);
      
      expect(result.entry_fill).toBe(102); // First bar after start index open price
      expect(result.exit_reason).toBe('expiry'); // Should not hit stop in this example
    });

    it('should handle limit entry', () => {
      const plan: Plan = {
        side: 'long',
        entry_type: 'limit',
        entry_price: 103,
        stop_price: 95,
        size: 1,
        expiry_bars: 10
      };
      
      const result = simulate(baseBars, 0, plan);
      
      // With the bars provided, the limit order at 103 would be filled on bar 2 (time 2)
      // since low(100) <= 103 <= high(107) on that bar
      expect(result.entry_fill).toBe(103); // Fill at limit price
    });

    it('should handle gap through entry', () => {
      const barsWithGap: Bar[] = [
        { time: 1, open: 100, high: 105, low: 95, close: 102, volume: 1000 },
        { time: 2, open: 120, high: 125, low: 115, close: 122, volume: 1200 } // Gap up
      ];
      
      const plan: Plan = {
        side: 'long',
        entry_type: 'limit',
        entry_price: 110, // Price in the gap
        stop_price: 95,
        size: 1,
        expiry_bars: 10
      };
      
      const result = simulate(barsWithGap, 0, plan);
      
      // Should fill at the open price when there's a gap through the limit level
      expect(result.entry_fill).toBe(120);
    });

    it('should trigger stop loss correctly', () => {
      const plan: Plan = {
        side: 'long',
        entry_type: 'market_next_open',
        stop_price: 101, // Will be hit on bar 2 where low=100
        size: 1,
        expiry_bars: 10
      };
      
      const result = simulate(baseBars, 0, plan);
      
      expect(result.exit_reason).toBe('sl');
      expect(result.exit_price).toBe(101); // Stop price for SL
    });

    it('should handle take profit', () => {
      const plan: Plan = {
        side: 'long',
        entry_type: 'market_next_open',
        entry_price: 102,
        stop_price: 95,
        take_profit: 110, // Will be hit on bar 4 where high=111
        size: 1,
        expiry_bars: 10
      };
      
      const result = simulate(baseBars, 0, plan);
      
      expect(result.exit_reason).toBe('tp');
      expect(result.exit_price).toBe(110); // Take profit price
    });

    it('should handle expiry', () => {
      const plan: Plan = {
        side: 'long',
        entry_type: 'market_next_open',
        stop_price: 90,
        size: 1,
        expiry_bars: 1 // Only allow 1 bar after entry
      };
      
      const result = simulate(baseBars, 0, plan);
      
      expect(result.exit_reason).toBe('expiry');
      // bars_elapsed counts from entry bar to exit bar (inclusive), so if entry is at index 1 and
      // expiry triggers at index 2 (1 bar after entry), then bars_elapsed = 2 - 1 + 1 = 2
      expect(result.bars_elapsed).toBe(2);
    });

    it('should compute profit/loss correctly for long position', () => {
      const plan: Plan = {
        side: 'long',
        entry_type: 'market_next_open',
        stop_price: 90,
        size: 2, // Size of 2
        expiry_bars: 10
      };
      
      const result = simulate(baseBars, 0, plan);
      // Entry at 102, exit at close of last bar (110), long position: (110 - 102) * 2 = 16
      const expectedPL = (110 - 102) * 2; // Positive for long profit
      expect(result.pl).toBeCloseTo(expectedPL, 1);
    });

    it('should compute profit/loss correctly for short position', () => {
      const plan: Plan = {
        side: 'short',
        entry_type: 'market_next_open',
        entry_price: 102,
        stop_price: 115,
        size: 2, // Size of 2
        expiry_bars: 10
      };
      
      const result = simulate(baseBars, 0, plan);
      // Entry at 102, exit at close of last bar (110), short position: (102 - 110) * 2 = -16
      const expectedPL = (102 - 110) * 2; // Negative for short loss
      expect(result.pl).toBeCloseTo(expectedPL, 1);
    });
  });
});