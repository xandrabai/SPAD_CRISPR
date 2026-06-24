/**
 * Signal Data Module
 * 
 * Currently uses mock deterministic data for development.
 * Replace with real lab machine data import here.
 * 
 * Raw signal is the direct detector input.
 * LED and Fluorescence are derived via signal separation algorithm.
 */

import { separateSignal } from "../algorithms/signalSeparation";

export interface SignalDataPoint {
  t: number;
  raw: number;
  led: number;
  fluor: number;
}

/**
 * Mock signal data generator (deterministic)
 * Generates raw detector signal, then applies separation algorithm
 * TODO: Replace with real lab machine data import
 */
export const buildSignalData = (): SignalDataPoint[] => {
  let s = 42;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967295;
  };
  
  return Array.from({ length: 301 }, (_, i) => {
    const t = parseFloat((i / 10).toFixed(1));
    const pp = t % 1;
    
    // Mock LED excitation pulse (synthetic ground truth for testing)
    const ledPulse = Math.max(0, Math.round(860 * Math.exp(-((pp - 0.5) ** 2) / 0.008)));
    
    // Mock fluorescence growth (synthetic ground truth for testing)
    const fluorGrowth =
      t < 10
        ? Math.max(0, Math.round(78 + 24 * (t / 10) + (r() - 0.5) * 14))
        : Math.max(
            0,
            Math.round(102 + 158 * (1 - Math.exp(-0.27 * (t - 10))) + (r() - 0.5) * 18)
          );
    
    // Combined raw detector signal (what comes from the instrument)
    const rawSignal = Math.max(0, Math.round(ledPulse + fluorGrowth * 0.38 + (r() - 0.5) * 55));
    
    // Apply signal separation algorithm to derive LED and Fluorescence
    const { led, fluor } = separateSignal(rawSignal, 25);
    
    return { t, raw: rawSignal, led, fluor };
  });
};

export const getSamplePoint = (data: SignalDataPoint[], t: number): SignalDataPoint =>
  data[Math.min(Math.round(t * 10), data.length - 1)];
