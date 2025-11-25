import { z } from "zod";

// Validation for plan parameters based on business rules
export const validatePlan = (side: 'long' | 'short', entry_type: 'limit' | 'market_next_open', entry_price: number | undefined, stop_price: number, take_profit: number | undefined) => {
  if (entry_type === 'limit' && (entry_price === undefined || isNaN(entry_price))) {
    throw new Error('Entry price is required for limit orders');
  }

  if (isNaN(stop_price)) {
    throw new Error('Stop price is required');
  }

  if (side === 'long') {
    // For long positions: stop < entry < take_profit (if provided)
    if (entry_type === 'limit' && entry_price !== undefined) {
      if (stop_price >= entry_price) {
        throw new Error('For long positions, stop price must be less than entry price');
      }
      if (take_profit !== undefined && entry_price >= take_profit) {
        throw new Error('For long positions, entry price must be less than take profit');
      }
    }
    if (take_profit !== undefined && stop_price >= take_profit) {
      throw new Error('For long positions, stop price must be less than take profit');
    }
  } else if (side === 'short') {
    // For short positions: stop > entry > take_profit (if provided)
    if (entry_type === 'limit' && entry_price !== undefined) {
      if (stop_price <= entry_price) {
        throw new Error('For short positions, stop price must be greater than entry price');
      }
      if (take_profit !== undefined && entry_price <= take_profit) {
        throw new Error('For short positions, entry price must be greater than take profit');
      }
    }
    if (take_profit !== undefined && stop_price <= take_profit) {
      throw new Error('For short positions, stop price must be greater than take profit');
    }
  }
};

// Validation for round parameters
export const validateRoundParams = (universe: string[], view_tfs: string[], lookback: number, forward_max: number) => {
  if (!universe || universe.length === 0) {
    throw new Error('Universe must contain at least one asset class');
  }
  
  if (!view_tfs || view_tfs.length === 0) {
    throw new Error('At least one timeframe must be specified');
  }
  
  if (lookback <= 0 || lookback > 10000) { // reasonable upper limit
    throw new Error('Lookback must be a positive number less than 10000');
  }
  
  if (forward_max <= 0 || forward_max > 10000) {
    throw new Error('Forward max must be a positive number less than 10000');
  }
};

// Validation for plan parameters
export const validatePlanParams = (side: string, entry_type: string, stop_price: number, size: number, expiry_bars: number) => {
  if (!['long', 'short'].includes(side)) {
    throw new Error('Side must be either "long" or "short"');
  }
  
  if (!['limit', 'market_next_open'].includes(entry_type)) {
    throw new Error('Entry type must be either "limit" or "market_next_open"');
  }
  
  if (isNaN(stop_price) || stop_price <= 0) {
    throw new Error('Stop price must be a positive number');
  }
  
  if (isNaN(size) || size <= 0) {
    throw new Error('Size must be a positive number');
  }
  
  if (isNaN(expiry_bars) || expiry_bars <= 0) {
    throw new Error('Expiry bars must be a positive number');
  }
};

// Validation for simulation parameters
export const validateSimulationParams = (startIndex: number, baseSeries: any[], plan: any) => {
  if (startIndex < 0 || startIndex >= baseSeries.length) {
    throw new Error(`Start index ${startIndex} is out of bounds for series of length ${baseSeries.length}`);
  }
  
  if (baseSeries.length <= startIndex) {
    throw new Error('Insufficient data for simulation');
  }
};