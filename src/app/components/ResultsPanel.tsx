/**
 * ResultsPanel Component
 * 
 * Right column displaying detection results, signal quality, and AI summary.
 * 
 * Props:
 * - status: Current analysis status
 * - confidence: Algorithm confidence percentage
 * - elapsed: Time elapsed in seconds
 * - signalQuality: Signal quality percentage
 * - trendPoints: Selected trend points (for algorithm context)
 * - histogramStats: Optional histogram statistics from imported data
 */

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { PulsingDot } from "./ui/PulsingDot";
import { AISummary } from "./AISummary";
import { HistogramStats } from "../utils/histogramParser";

interface TrendPoint {
  t: number;
  label: string;
  tLabel: string;
  fluor: number;
  led: number;
  raw: number;
}

interface ResultsPanelProps {
  status: "analyzing" | "positive" | "negative";
  confidence: number;
  elapsed: number;
  signalQuality: number;
  trendPoints: TrendPoint[];
  histogramStats?: HistogramStats;
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  status,
  confidence,
  elapsed,
  signalQuality,
  trendPoints,
  histogramStats,
}) => {
  const [whyOpen, setWhyOpen] = useState(false);

  return (
    <div
      style={{
        background: "#1C2B3A",
        borderRadius: 12,
        border: "1px solid rgba(255,255,255,0.07)",
        display: "flex",
        flexDirection: "column",
        padding: 18,
        gap: 14,
        overflow: "hidden",
      }}
    >
      <div>
        <span style={{ fontSize: 13, fontWeight: 600, color: "#E2E8F0" }}>
          Detection Result
        </span>
        <p style={{ fontSize: 10, color: "#475569", marginTop: 3 }}>
          Updated at window close
        </p>
      </div>

      {/* Status badge */}
      <div
        style={{
          borderRadius: 10,
          padding: "20px 14px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          border:
            status === "positive"
              ? "1px solid rgba(34,197,94,0.35)"
              : status === "negative"
              ? "1px solid rgba(239,68,68,0.35)"
              : "1px solid rgba(245,158,11,0.25)",
          background:
            status === "positive"
              ? "rgba(34,197,94,0.08)"
              : status === "negative"
              ? "rgba(239,68,68,0.08)"
              : "rgba(245,158,11,0.06)",
          animation: status === "analyzing" ? "statusPulse 2s ease-in-out infinite" : "none",
        }}
      >
        {status === "analyzing" && <PulsingDot color="#F59E0B" />}

        <span
          style={{
            fontSize: status === "analyzing" ? 18 : 22,
            fontWeight: 800,
            letterSpacing: "0.12em",
            color:
              status === "positive"
                ? "#22C55E"
                : status === "negative"
                ? "#EF4444"
                : "#F59E0B",
            fontFamily: "'JetBrains Mono', monospace",
            textAlign: "center",
          }}
        >
          {status === "positive"
            ? "POSITIVE"
            : status === "negative"
            ? "NEGATIVE"
            : "ANALYZING…"}
        </span>

        {status === "analyzing" && (
          <span
            style={{
              fontSize: 10,
              color: "rgba(245,158,11,0.6)",
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {elapsed.toFixed(1)}s elapsed
          </span>
        )}
        {status === "positive" && (
          <span
            style={{
              fontSize: 10,
              color: "rgba(34,197,94,0.7)",
              fontFamily: "'JetBrains Mono', monospace",
              textAlign: "center",
            }}
          >
            Pathogen detected
          </span>
        )}
      </div>

      {/* Signal quality indicator */}
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginBottom: 5,
          }}
        >
          <span style={{ fontSize: 10, color: "#475569" }}>Signal Quality</span>
          <span
            style={{
              fontSize: 10,
              fontFamily: "'JetBrains Mono', monospace",
              color: signalQuality > 70 ? "#22C55E" : "#F59E0B",
            }}
          >
            {signalQuality}%
          </span>
        </div>
        <div
          style={{
            width: "100%",
            height: 3,
            background: "rgba(255,255,255,0.06)",
            borderRadius: 99,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${signalQuality}%`,
              height: "100%",
              background: signalQuality > 70 ? "#22C55E" : "#F59E0B",
              borderRadius: 99,
            }}
          />
        </div>
        <p
          style={{
            fontSize: 9,
            color: "#334155",
            marginTop: 4,
            fontFamily: "'JetBrains Mono', monospace",
          }}
        >
          SNR: 18.4 dB · {Math.round((elapsed * 10) / 10)} samples · 10 Hz
        </p>
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: "rgba(255,255,255,0.05)" }} />

      {/* Algorithm explanation - collapsible */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <button
          onClick={() => setWhyOpen((p) => !p)}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            padding: 0,
            paddingBottom: 8,
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            color: "#94A3B8",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 500 }}>Analysis Details</span>
          {whyOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>

        {whyOpen && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column" }}>
            <AISummary 
              status={status} 
              confidence={confidence} 
              elapsed={elapsed}
              histogramStats={histogramStats}
            />
          </div>
        )}
      </div>

      {/* Annotation callout */}
      <div
        style={{
          marginTop: "auto",
          padding: "8px 10px",
          background: "rgba(59,130,246,0.06)",
          border: "1px solid rgba(59,130,246,0.15)",
          borderRadius: 6,
          fontSize: 9,
          color: "#475569",
          lineHeight: 1.5,
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        ↳ Badge updates automatically after 30 s sampling window completes
      </div>
    </div>
  );
};
