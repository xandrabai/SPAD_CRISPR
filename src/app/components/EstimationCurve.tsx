/**
 * EstimationCurve Component
 * 
 * Displays either a histogram visualization (if histogram data is provided)
 * or a trend curve based on selected sample points.
 * 
 * Props:
 * - trendPoints: Selected sample points with their signal values
 * - isLogGrowth: Whether log growth trend is detected (from placeholder algorithm)
 * - histogramData: Optional histogram data to display instead of trend
 */

import { useMemo } from "react";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
} from "recharts";
import { HistogramPoint } from "../utils/histogramParser";

export interface TrendPoint {
  t: number;
  label: string;
  tLabel: string;
  fluor: number;
  led: number;
  raw: number;
}

interface EstimationCurveProps {
  trendPoints: TrendPoint[];
  isLogGrowth: boolean;
  histogramData?: HistogramPoint[];
}

/**
 * PLACEHOLDER: Replace this with your actual algorithm
 * This function should take sample points and return trend analysis
 */
const calculateTrend = (points: TrendPoint[]): { isLogGrowth: boolean; confidence: number } => {
  if (points.length < 2) {
    return { isLogGrowth: false, confidence: 0 };
  }

  // PLACEHOLDER ALGORITHM:
  // Currently just checks if last fluorescence > 1.4x first fluorescence
  // TODO: Replace with actual kinetic curve fitting algorithm
  const ratio = points[points.length - 1].fluor / (points[0].fluor || 1);
  const isGrowth = ratio > 1.4;

  return {
    isLogGrowth: isGrowth,
    confidence: isGrowth ? 0.85 : 0.45,
  };
};

/**
 * Custom tooltip for histogram display
 */
const HistogramTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  return (
    <div
      style={{
        background: "#0A1520",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 6,
        padding: "8px 10px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
      }}
    >
      <p style={{ color: "#94A3B8", margin: 0 }}>
        Bin: <span style={{ color: "#fff", fontWeight: 500 }}>{data.bin}</span>
      </p>
      <p style={{ color: "#94A3B8", margin: "3px 0 0 0" }}>
        Count: <span style={{ color: "#fff", fontWeight: 500 }}>{data.count.toLocaleString()}</span>
      </p>
    </div>
  );
};

export const EstimationCurve: React.FC<EstimationCurveProps> = ({
  trendPoints,
  isLogGrowth,
  histogramData,
}) => {
  const trendResult = useMemo(() => calculateTrend(trendPoints), [trendPoints]);

  // Debug logging
  useMemo(() => {
    if (histogramData && histogramData.length > 0) {
      console.log("📊 [EstimationCurve] Rendering histogram:", {
        binCount: histogramData.length,
        first5: histogramData.slice(0, 5),
        totalCounts: histogramData.reduce((sum, p) => sum + p.count, 0),
      });
    } else {
      console.log("📊 [EstimationCurve] Rendering trend curve (no histogram data)");
    }
  }, [histogramData]);

  // If histogram data is provided, DO NOT render it here
  // Histogram is now rendered in the left column (Zone 1) to avoid duplication
  // EstimationCurve focuses on trend analysis only
  
  // Always render trend curve
  return (
    <div style={{ marginTop: "auto" }}>
      {/* Trend label */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <span style={{ fontSize: 11, color: "#64748B" }}>Fitted trend</span>
        <span
          style={{
            fontSize: 10,
            padding: "2px 8px",
            borderRadius: 99,
            fontWeight: 600,
            background: isLogGrowth ? "rgba(34,197,94,0.12)" : "rgba(100,116,139,0.12)",
            color: isLogGrowth ? "#22C55E" : "#64748B",
            border: `1px solid ${
              isLogGrowth ? "rgba(34,197,94,0.25)" : "rgba(100,116,139,0.2)"
            }`,
          }}
        >
          {isLogGrowth ? "Log Growth Trend" : "Linear / No Growth"}
        </span>
      </div>

      {/* Mini trend chart */}
      <div style={{ height: 130, flexShrink: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={trendPoints.length ? trendPoints : [{ t: 0, fluor: 0 }]}
            margin={{ top: 4, right: 4, left: -28, bottom: 4 }}
          >
            <CartesianGrid
              strokeDasharray="2 4"
              stroke="rgba(255,255,255,0.03)"
              vertical={false}
            />
            <XAxis
              dataKey="t"
              tick={{
                fill: "#334155",
                fontSize: 9,
                fontFamily: "'JetBrains Mono', monospace",
              }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{
                fill: "#334155",
                fontSize: 9,
                fontFamily: "'JetBrains Mono', monospace",
              }}
              axisLine={false}
              tickLine={false}
            />
            <Line
              dataKey="fluor"
              stroke="#22C55E"
              strokeWidth={2}
              dot={
                trendPoints.length > 1
                  ? { fill: "#22C55E", r: 5, stroke: "#0F1923", strokeWidth: 2 }
                  : false
              }
              activeDot={false}
              type="monotone"
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Algorithm info placeholder */}
      <div
        style={{
          marginTop: 12,
          padding: "8px 10px",
          background: "rgba(59,130,246,0.06)",
          border: "1px solid rgba(59,130,246,0.15)",
          borderRadius: 6,
          fontSize: 9,
          color: "#475569",
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        ⚙️ Algorithm: Placeholder - implement your curve fitting logic here
      </div>
    </div>
  );
};
