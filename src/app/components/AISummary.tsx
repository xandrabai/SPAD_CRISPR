/**
 * AISummary Component
 * 
 * Displays AI-generated summary of the analysis results.
 * For histogram data: generates automatic summary from bin statistics.
 * For signal data: integrates with AI service (placeholder).
 * 
 * Props:
 * - status: Current analysis status (analyzing, positive, negative)
 * - confidence: Algorithm confidence percentage
 * - elapsed: Time elapsed in seconds
 * - histogramStats: Optional histogram statistics from imported SPAD data
 */

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { HistogramStats } from "../utils/histogramParser";

interface AISummaryProps {
  status: "analyzing" | "positive" | "negative";
  confidence: number;
  elapsed: number;
  histogramStats?: HistogramStats;
}

/**
 * Generate summary for histogram data
 */
const generateHistogramSummary = (stats: HistogramStats): string => {
  const totalMillions = (stats.totalCounts / 1_000_000).toFixed(2);
  const meanStr = Math.round(stats.meanCount).toLocaleString();
  const peakCountStr = stats.peakCount.toLocaleString();
  
  return `Imported histogram contains ${stats.binCount} bins with ${totalMillions} million total photon counts. Peak intensity occurs at bin ${stats.peakBin} with ${peakCountStr} counts (mean: ${meanStr}/bin).`;
};

/**
 * PLACEHOLDER: Replace this with your actual AI service
 * This should call an API endpoint that generates analysis summaries
 */
const generateAISummary = (
  status: string,
  confidence: number,
  elapsed: number,
  histogramStats?: HistogramStats
): { summary: string; confidence: number } => {
  // If histogram data is available, generate histogram-specific summary
  if (histogramStats) {
    return {
      summary: generateHistogramSummary(histogramStats),
      confidence: 0.95,
    };
  }
  
  // PLACEHOLDER: This is a mock implementation for signal data
  // TODO: Replace with actual AI API call (e.g., OpenAI, Claude, or custom service)
  
  if (status === "analyzing") {
    return {
      summary: "Analysis in progress... waiting for algorithm to complete.",
      confidence: confidence,
    };
  }

  if (status === "positive") {
    return {
      summary:
        "Fluorescence curve shows accelerating growth consistent with log-phase CRISPR cleavage kinetics. Extracted signal exceeds positive threshold with high confidence.",
      confidence: confidence,
    };
  }

  return {
    summary:
      "Signal measurements do not meet criteria for pathogen detection. Results suggest either absence of target or insufficient sample concentration.",
    confidence: confidence,
  };
};

export const AISummary: React.FC<AISummaryProps> = ({ 
  status, 
  confidence, 
  elapsed,
  histogramStats,
}) => {
  const [fullData, setFullData] = useState(false);
  const { summary, confidence: aiConfidence } = generateAISummary(status, confidence, elapsed, histogramStats);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        fontSize: 11,
        lineHeight: 1.55,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <p style={{ color: "#94A3B8", margin: 0 }}>{summary}</p>
      </div>

      {fullData && (
        <div
          style={{
            marginTop: 4,
            padding: "10px 12px",
            background: "rgba(0,0,0,0.3)",
            borderRadius: 6,
            border: "1px solid rgba(255,255,255,0.05)",
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10,
            color: "#475569",
            display: "flex",
            flexDirection: "column",
            gap: 3,
          }}
        >
          {(histogramStats ? [
            ["total_photon_counts", histogramStats.totalCounts.toLocaleString()],
            ["peak_bin", histogramStats.peakBin.toString()],
            ["peak_count", histogramStats.peakCount.toLocaleString()],
            ["mean_count_per_bin", Math.round(histogramStats.meanCount).toLocaleString()],
            ["histogram_bins", histogramStats.binCount.toString()],
            ["summary_confidence", `${Math.round(aiConfidence * 100)}%`],
          ] : [
            ["ai_model", "Placeholder v1.0"],
            ["summary_confidence", `${Math.round(aiConfidence * 100)}%`],
            ["analysis_timestamp", new Date().toISOString()],
            ["data_points_used", "3"],
            ["status", status.toUpperCase()],
          ])
          .map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{k}:</span>
              <span style={{ color: "#94A3B8" }}>{v}</span>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={() => setFullData((p) => !p)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          background: "transparent",
          border: "none",
          cursor: "pointer",
          color: "#3B82F6",
          fontSize: 10,
          padding: 0,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <ExternalLink size={10} />
        {fullData ? "Hide full data" : "See full data"}
      </button>

      {/* Placeholder callout */}
      <div
        style={{
          marginTop: 8,
          padding: "8px 10px",
          background: histogramStats ? "rgba(34,197,94,0.06)" : "rgba(245,158,11,0.06)",
          border: histogramStats ? "1px solid rgba(34,197,94,0.15)" : "1px solid rgba(245,158,11,0.15)",
          borderRadius: 6,
          fontSize: 9,
          color: "#475569",
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {histogramStats ? "✓ Histogram auto-summary generated from SPAD data" : "📝 AI Summary: Placeholder - integrate your LLM/AI service here"}
      </div>
    </div>
  );
};
