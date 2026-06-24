import { useState, useEffect, useMemo, useRef } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceDot,
} from "recharts";
import {
  Activity,
  Wifi,
  WifiOff,
  Play,
  AlertCircle,
  Clock,
  Microscope,
  FlaskConical,
} from "lucide-react";
import { buildSignalData, getSamplePoint, SignalDataPoint } from "./data/signalData";
import { EstimationCurve, TrendPoint } from "./components/EstimationCurve";
import { ResultsPanel } from "./components/ResultsPanel";
import { HistogramUpload } from "./components/HistogramUpload";
import { PulsingDot } from "./components/ui/PulsingDot";
import { HistogramPoint, HistogramStats, computeHistogramStats } from "./utils/histogramParser";

const SIG = buildSignalData();

/* ── Types ──────────────────────────────────────────────────────────── */
type CK = "led" | "raw" | "fluor";
type Status = "analyzing" | "positive" | "negative";

/* ── Custom chart tooltip ───────────────────────────────────────────── */
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "#0A1520",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 8,
        padding: "10px 14px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
      }}
    >
      <p style={{ color: "#64748B", marginBottom: 6 }}>{label}s elapsed · Click to select sample</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
          <span
            style={{
              display: "inline-block",
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: p.color,
            }}
          />
          <span style={{ color: "#94A3B8" }}>{p.name}:</span>
          <span style={{ color: "#fff", fontWeight: 500 }}>
            {Number(p.value).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ── Histogram tooltip ─────────────────────────────────────────────────– */
const HistogramTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  return (
    <div
      style={{
        background: "#0A1520",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 8,
        padding: "10px 14px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
      }}
    >
      <p style={{ color: "#64748B", marginBottom: 3 }}>Bin: <span style={{ color: "#fff", fontWeight: 500 }}>{data.bin}</span></p>
      <p style={{ color: "#64748B", margin: 0 }}>Count: <span style={{ color: "#fff", fontWeight: 500 }}>{data.count.toLocaleString()}</span></p>
    </div>
  );
};

/* ── Confidence bar ─────────────────────────────────────────────────── */
const ConfidenceBar = ({ value }: { value: number }) => {
  const color = value > 70 ? "#22C55E" : value > 40 ? "#F59E0B" : "#EF4444";
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
        <span style={{ fontSize: 11, color: "#64748B" }}>Algorithm Confidence</span>
        <span
          style={{
            fontSize: 11,
            fontFamily: "'JetBrains Mono', monospace",
            color: "#E2E8F0",
            fontWeight: 600,
          }}
        >
          {Math.round(value)}%
        </span>
      </div>
      <div
        style={{
          width: "100%",
          height: 4,
          background: "rgba(255,255,255,0.06)",
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${value}%`,
            height: "100%",
            background: color,
            borderRadius: 99,
            transition: "width 0.3s ease, background 0.5s ease",
          }}
        />
      </div>
    </div>
  );
};

/* ── Main component ─────────────────────────────────────────────────── */
export default function App() {
  const [curves, setCurves] = useState<Record<CK, boolean>>({
    led: false,
    raw: true,
    fluor: false,
  });
  // Track selected points by their time values
  const [selectedTimes, setSelectedTimes] = useState<Set<number>>(new Set([5, 15, 25]));
  const [status, setStatus] = useState<Status>("analyzing");
  const [fullData, setFullData] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [confidence, setConfidence] = useState(0);
  const [isLive, setIsLive] = useState(true);
  const [hoveredSample, setHoveredSample] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisComplete, setAnalysisComplete] = useState(false);
  
  // Histogram state
  const [histogramData, setHistogramData] = useState<HistogramPoint[] | null>(null);
  const [histogramStats, setHistogramStats] = useState<HistogramStats | undefined>(undefined);
  
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  // Handle histogram upload
  const handleHistogramLoad = (histogram: HistogramPoint[]) => {
    const maxCount = Math.max(...histogram.map(h => h.count));
    const minCount = Math.min(...histogram.map(h => h.count));
    
    console.log("📤 [handleHistogramLoad] File upload received:", {
      histogramLength: histogram.length,
      maxCount,
      minCount,
      isExactly3840: histogram.length === 3840,
      firstBin: histogram[0],
      lastBin: histogram[histogram.length - 1],
      timestamp: new Date().toISOString(),
    });
    
    // CRITICAL: Using setState replacement, NOT append
    console.log("🔄 [handleHistogramLoad] Setting histogramData (replacing, not appending)");
    setHistogramData(histogram);
    
    const stats = computeHistogramStats(histogram);
    console.log("📊 [handleHistogramLoad] Computed stats:", stats);
    setHistogramStats(stats);
  };

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsed((prev) => {
        if (prev >= 30) {
          clearInterval(timerRef.current);
          setStatus("positive");
          setIsLive(false);
          return 30;
        }
        return parseFloat((prev + 0.1).toFixed(1));
      });
      setConfidence((p) => Math.min(p + 0.29, 87));
    }, 100);
    return () => clearInterval(timerRef.current);
  }, []);

  // Log histogram state changes and debug growing page
  useEffect(() => {
    if (histogramData && histogramData.length > 0) {
      const maxCount = Math.max(...histogramData.map(d => d.count));
      const minCount = Math.min(...histogramData.map(d => d.count));
      const sorted = [...histogramData].sort((a, b) => b.count - a.count);
      const top10 = sorted.slice(0, 10);
      
      console.log("🎯 [App] histogramData updated:", {
        length: histogramData.length,
        maxCount,
        minCount,
        medianCount: sorted[Math.floor(sorted.length / 2)]?.count,
        top10Counts: top10.map(p => `bin${p.bin}:${p.count}`),
        stats: histogramStats,
        timestamp: new Date().toISOString(),
      });
      
      // Check for outliers exceeding uint16 max (65535)
      if (maxCount > 65535) {
        console.warn("⚠️ [App] OUTLIER DETECTED: Max count exceeds uint16 max (65535)!", maxCount);
      }
    }
  }, [histogramData, histogramStats]);

  const visibleData = useMemo(
    () => SIG.slice(0, Math.round(elapsed * 10) + 1),
    [elapsed]
  );

  const toggle = (k: CK) => setCurves((p) => ({ ...p, [k]: !p[k] }));
  const allActive = curves.led && curves.raw && curves.fluor;

  // Handle clicking on chart points to select/deselect samples
  const handleChartClick = (dataPoint: SignalDataPoint) => {
    setSelectedTimes((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(dataPoint.t)) {
        newSet.delete(dataPoint.t);
      } else {
        newSet.add(dataPoint.t);
      }
      return newSet;
    });
  };

  // Convert selected times to trend points with data
  const trendPoints: TrendPoint[] = useMemo(
    () =>
      Array.from(selectedTimes)
        .sort((a, b) => a - b)
        .map((t, i) => {
          const sv = getSamplePoint(SIG, t);
          return {
            t: sv.t,
            label: `S${i + 1}`,
            tLabel: `t = ${t.toFixed(1)} s`,
            fluor: sv.fluor,
            led: sv.led,
            raw: sv.raw,
          };
        }),
    [selectedTimes]
  );

  // Calculate trend from selected points
  const isLogGrowth = useMemo(() => {
    if (trendPoints.length < 2) return false;
    const ratio = trendPoints[trendPoints.length - 1].fluor / (trendPoints[0].fluor || 1);
    return ratio > 1.4;
  }, [trendPoints]);

  // Handle signal separation algorithm
  const handleStartAnalysis = async () => {
    setIsAnalyzing(true);
    setAnalysisProgress(0);

    // Simulate algorithm processing with progress updates
    // In production, this would call your actual signal separation algorithm
    for (let i = 0; i <= 100; i += 5) {
      setAnalysisProgress(i);
      await new Promise((resolve) => setTimeout(resolve, 50)); // 1 second total
    }

    // Analysis complete - show LED and Fluorescence
    setIsAnalyzing(false);
    setAnalysisComplete(true);
    setCurves({ led: true, raw: true, fluor: true });
  };

  const signalQuality = 74;
  const runDisabled = signalQuality < 50 || isAnalyzing;

  /* ── Curve button config ── */
  const CURVE_BTNS: { key: CK; label: string }[] = [
    { key: "raw", label: "Raw" },
    { key: "led", label: "LED" },
    { key: "fluor", label: "Fluorescence" },
  ];

  const CURVE_COLORS: Record<CK, string> = {
    raw: "#6B7280",
    led: "#3B82F6",
    fluor: "#22C55E",
  };

  const CURVE_BG: Record<CK, string> = {
    raw: "rgba(107,114,128,0.12)",
    led: "rgba(59,130,246,0.12)",
    fluor: "rgba(34,197,94,0.12)",
  };

  const isCurveActive = (k: string) => curves[k as CK];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: "#0F1923",
        color: "#E2E8F0",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* keyframe for pulsing */}
      <style>{`
        @keyframes ping {
          75%, 100% { transform: scale(2); opacity: 0; }
        }
        @keyframes statusPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(245,158,11,0.3); }
          50% { box-shadow: 0 0 0 8px rgba(245,158,11,0); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 99px; }
      `}</style>

      {/* ── Navigation ──────────────────────────────────────────── */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
          height: 52,
          borderBottom: "1px solid rgba(255,255,255,0.07)",
          background: "#121E2B",
          flexShrink: 0,
        }}
      >
        {/* Left: branding */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              background: "rgba(34,197,94,0.15)",
              border: "1px solid rgba(34,197,94,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <FlaskConical size={14} color="#22C55E" />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "#E2E8F0", lineHeight: 1 }}>
              SPAD-Based Kinetic Fluorescence
            </span>
            <span style={{ fontSize: 11, color: "#64748B", fontFamily: "'JetBrains Mono', monospace", lineHeight: 1.4 }}>
              CRISPR Pathogen Detector · v2.4.1
            </span>
          </div>
        </div>

        {/* Right: status + timer + button */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {/* Live/Idle chip */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 12px",
              borderRadius: 99,
              border: isLive
                ? "1px solid rgba(34,197,94,0.35)"
                : "1px solid rgba(100,116,139,0.3)",
              background: isLive ? "rgba(34,197,94,0.08)" : "rgba(100,116,139,0.08)",
              fontSize: 11,
              fontWeight: 500,
              color: isLive ? "#22C55E" : "#64748B",
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {isLive ? <Wifi size={11} /> : <WifiOff size={11} />}
            {isLive ? "Live" : "Idle"}
            {isLive && <PulsingDot color="#22C55E" />}
          </div>

          {/* Timer */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11,
              color: "#64748B",
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            <Clock size={11} />
            {elapsed.toFixed(1)}s / 30.0s
          </div>

          {/* Divider */}
          <div
            style={{ width: 1, height: 20, background: "rgba(255,255,255,0.08)" }}
          />

          {/* Run Analysis button with tooltip */}
          <div style={{ position: "relative" }} className="group">
            <button
              disabled={runDisabled || isAnalyzing}
              onClick={handleStartAnalysis}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 16px",
                borderRadius: 8,
                border: "none",
                background: runDisabled || isAnalyzing ? "rgba(34,197,94,0.2)" : "#16A34A",
                color: runDisabled || isAnalyzing ? "rgba(34,197,94,0.4)" : "#fff",
                fontSize: 13,
                fontWeight: 600,
                cursor: runDisabled || isAnalyzing ? "not-allowed" : "pointer",
                transition: "background 0.2s",
                fontFamily: "'Inter', sans-serif",
              }}
              onMouseEnter={(e) => {
                if (!runDisabled && !isAnalyzing)
                  (e.currentTarget as HTMLElement).style.background = "#15803D";
              }}
              onMouseLeave={(e) => {
                if (!runDisabled && !isAnalyzing)
                  (e.currentTarget as HTMLElement).style.background = "#16A34A";
              }}
            >
              <Play size={12} fill="currentColor" />
              {isAnalyzing ? "Analyzing..." : "Start Analysis"}
            </button>

            {runDisabled && !isAnalyzing && (
              <div
                className="group-hover:opacity-100"
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 8px)",
                  background: "#0A1520",
                  border: "1px solid rgba(245,158,11,0.3)",
                  borderRadius: 8,
                  padding: "8px 12px",
                  fontSize: 11,
                  color: "#F59E0B",
                  whiteSpace: "nowrap",
                  opacity: 0,
                  transition: "opacity 0.15s",
                  pointerEvents: "none",
                  zIndex: 50,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <AlertCircle size={11} />
                Signal quality too low — check sample
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Main grid ───────────────────────────────────────────── */}
      <main
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "1fr 290px 210px",
          gap: 12,
          padding: 12,
          minHeight: 0,
        }}
      >
        {/* ══════════════════════════════════════════════════════
            Zone 1 — Signal Histogram
        ══════════════════════════════════════════════════════ */}
        <section
          style={{
            background: "#1C2B3A",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.07)",
            display: "flex",
            flexDirection: "column",
            padding: 20,
            minHeight: 0,
            overflow: "hidden",
          }}
        >
          {/* Header row */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Activity size={14} color="#3B82F6" />
                <span style={{ fontSize: 13, fontWeight: 600, color: "#E2E8F0" }}>
                  Signal Histogram
                </span>
              </div>
              <p
                style={{
                  fontSize: 10,
                  color: "#475569",
                  marginTop: 3,
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                Raw input with derived LED/Fluorescence · 30 s window · 10 samples/s
              </p>
            </div>

            {/* Curve toggle buttons and histogram upload button */}
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {/* Histogram upload */}
              <div style={{ fontSize: 10, color: histogramData ? "#22C55E" : "#64748B" }}>
                {histogramData ? "✓ Histogram loaded" : "📤 Upload histogram"}
              </div>
              {CURVE_BTNS.map(({ key, label }) => {
                const active = isCurveActive(key);
                const isDisabled = !analysisComplete && (key === "led" || key === "fluor");
                return (
                  <button
                    key={key}
                    onClick={() => !isDisabled && toggle(key)}
                    disabled={isDisabled}
                    style={{
                      padding: "4px 12px",
                      borderRadius: 6,
                      border: `1px solid ${
                        isDisabled
                          ? "rgba(255,255,255,0.05)"
                          : active
                          ? CURVE_COLORS[key]
                          : "rgba(255,255,255,0.1)"
                      }`,
                      background: isDisabled
                        ? "rgba(255,255,255,0.02)"
                        : active
                        ? CURVE_BG[key]
                        : "transparent",
                      color: isDisabled ? "#334155" : active ? CURVE_COLORS[key] : "#475569",
                      fontSize: 11,
                      fontWeight: 500,
                      cursor: isDisabled ? "not-allowed" : "pointer",
                      transition: "all 0.15s",
                      fontFamily: "'Inter', sans-serif",
                      opacity: isDisabled ? 0.5 : 1,
                    }}
                    title={
                      isDisabled
                        ? "Click 'Start Analysis' to separate LED and Fluorescence signals"
                        : ""
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Histogram Upload Component */}
          <HistogramUpload 
            onHistogramLoad={handleHistogramLoad}
            onError={(error) => console.error("Histogram upload error:", error)}
          />

          {/* Chart - conditionally render histogram or empty state */}
          <div style={{ flex: 1, minHeight: 0 }}>
            {histogramData && histogramData.length > 0 ? (
              // Render uploaded histogram with flex layout to prevent page growth
              <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", gap: 8 }} ref={(el) => {
                if (el) {
                  console.log("📏 [Zone 1 Container]", {
                    clientHeight: el.clientHeight,
                    scrollHeight: el.scrollHeight,
                    offsetHeight: el.offsetHeight,
                  });
                }
              }}>
                <div style={{ flex: 1, minHeight: 0, height: 400, overflow: "hidden" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={histogramData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
                      onMouseMove={() => {
                        console.log("📊 [BarChart] Data length:", histogramData.length, "Max count:", Math.max(...histogramData.map(d => d.count)));
                      }}
                    >
                    <CartesianGrid
                      strokeDasharray="2 4"
                      stroke="rgba(255,255,255,0.03)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="bin"
                      tick={{
                        fill: "#334155",
                        fontSize: 8,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}
                      axisLine={false}
                      tickLine={false}
                      interval={Math.floor(histogramData.length / 8)}
                      label={{
                        value: "Bin Number",
                        position: "insideBottom",
                        offset: -12,
                        fill: "#334155",
                        fontSize: 10,
                        fontFamily: "'Inter', sans-serif",
                      }}
                    />
                    <YAxis
                      tick={{
                        fill: "#334155",
                        fontSize: 8,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={58}
                      label={{
                        value: "Photon Counts",
                        angle: -90,
                        position: "insideLeft",
                        offset: 16,
                        fill: "#334155",
                        fontSize: 10,
                        fontFamily: "'Inter', sans-serif",
                      }}
                    />
                    <RechartsTooltip content={<HistogramTooltip />} />
                    <Bar
                      dataKey="count"
                      fill="#22C55E"
                      radius={[2, 2, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
                </div>
                <div
                  style={{
                    marginTop: 0,
                    padding: "6px 8px",
                    background: "rgba(34,197,94,0.06)",
                    border: "1px solid rgba(34,197,94,0.15)",
                    borderRadius: 4,
                    fontSize: 8,
                    color: "#475569",
                    fontFamily: "'JetBrains Mono', monospace",
                    flexShrink: 0,
                  }}
                >
                  ✓ Rendering {histogramData.length} bins from uploaded SPAD histogram
                </div>
              </div>
            ) : (
              // Empty state - no histogram uploaded yet
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 16,
                  padding: 20,
                }}
              >
                <div
                  style={{
                    fontSize: 40,
                    color: "#334155",
                    opacity: 0.4,
                  }}
                >
                  📊
                </div>
                <div
                  style={{
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: "#94A3B8",
                      fontWeight: 500,
                      margin: 0,
                    }}
                  >
                    No histogram loaded
                  </p>
                  <p
                    style={{
                      fontSize: 11,
                      color: "#64748B",
                      margin: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    Upload a TXT histogram file above to visualize SPAD data
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Legend / Progress Indicator */}
          <div
            style={{
              display: "flex",
              gap: 24,
              paddingTop: 12,
              borderTop: "1px solid rgba(255,255,255,0.05)",
              flexShrink: 0,
              marginTop: 4,
              flexWrap: "wrap",
              height: 56,
              justifyContent: "flex-start",
              alignItems: "flex-start",
            }}
          >
            {isAnalyzing ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", justifyContent: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      fontSize: 11,
                      color: "#22C55E",
                      fontWeight: 500,
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#22C55E",
                        animation: "pulse 1.5s ease-in-out infinite",
                      }}
                    />
                    Separating signals...
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      color: "#64748B",
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >
                    {analysisProgress}%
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
                      width: `${analysisProgress}%`,
                      height: "100%",
                      background: "#22C55E",
                      borderRadius: 99,
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>
              </div>
            ) : (
              <>
                {[
                  { color: "#3B82F6", label: "LED Excitation", dash: false },
                  { color: "#6B7280", label: "Raw Signal", dash: true },
                  { color: "#22C55E", label: "Fluorescence (extracted)", dash: false },
                ].map(({ color, label, dash }) => (
                  <span
                    key={label}
                    style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 10, color: "#475569" }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        width: 18,
                        height: 0,
                        borderTop: dash ? `1.5px dashed ${color}` : `2px solid ${color}`,
                      }}
                    />
                    {label}
                  </span>
                ))}
              </>
            )}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════
            Zone 2 — Sampling & Trend Panel
        ══════════════════════════════════════════════════════ */}
        <aside
          style={{
            background: "#1C2B3A",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.07)",
            display: "flex",
            flexDirection: "column",
            padding: 18,
            gap: 16,
            overflow: "hidden",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Microscope size={13} color="#94A3B8" />
              <span style={{ fontSize: 13, fontWeight: 600, color: "#E2E8F0" }}>
                Sampling Points
              </span>
            </div>
            <p style={{ fontSize: 10, color: "#475569", marginTop: 3 }}>
              Click Fluorescence curve to select sample points
            </p>
          </div>

          {/* Selected samples list */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {trendPoints.length > 0 ? (
              trendPoints.map((point) => (
                <button
                  key={point.t}
                  onClick={() => handleChartClick({ t: point.t, led: point.led, raw: point.raw, fluor: point.fluor })}
                  onMouseEnter={() => setHoveredSample(point.t)}
                  onMouseLeave={() => setHoveredSample(null)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid rgba(34,197,94,0.4)",
                    background: "rgba(34,197,94,0.06)",
                    cursor: "pointer",
                    transition: "all 0.15s",
                    textAlign: "left",
                    fontFamily: "'Inter', sans-serif",
                  }}
                  onMouseOver={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.12)";
                  }}
                  onMouseOut={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.06)";
                  }}
                >
                  {/* Circle marker */}
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "2px solid #22C55E",
                      background: "rgba(34,197,94,0.15)",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#22C55E",
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >
                    {point.label}
                  </div>

                  <div style={{ flex: 1 }}>
                    <p
                      style={{
                        fontSize: 11,
                        color: "#94A3B8",
                        fontFamily: "'JetBrains Mono', monospace",
                        lineHeight: 1.2,
                        margin: 0,
                      }}
                    >
                      {point.tLabel}
                    </p>
                    <p
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#22C55E",
                        fontFamily: "'JetBrains Mono', monospace",
                        lineHeight: 1.4,
                        margin: 0,
                      }}
                    >
                      {point.fluor.toLocaleString()}
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 400,
                          color: "#334155",
                          marginLeft: 3,
                        }}
                      >
                        cts
                      </span>
                    </p>
                  </div>

                  <div
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: "#22C55E",
                      flexShrink: 0,
                    }}
                  />
                </button>
              ))
            ) : (
              <p
                style={{
                  fontSize: 11,
                  color: "#475569",
                  margin: "20px 0",
                  textAlign: "center",
                  fontStyle: "italic",
                }}
              >
                Click on chart points to select samples
              </p>
            )}
          </div>

          {/* Estimation Curve Component */}
          <EstimationCurve trendPoints={trendPoints} isLogGrowth={isLogGrowth} histogramData={histogramData || undefined} />

          {/* Confidence bar */}
          <div style={{ marginTop: 12 }}>
            <ConfidenceBar value={confidence} />
          </div>
        </aside>

        {/* ══════════════════════════════════════════════════════
            Zone 3 — Result Panel (using ResultsPanel component)
        ══════════════════════════════════════════════════════ */}
        <ResultsPanel
          status={status}
          confidence={confidence}
          elapsed={elapsed}
          signalQuality={signalQuality}
          trendPoints={trendPoints}
          histogramStats={histogramStats}
        />
      </main>

      {/* ── Bottom status bar ──────────────────────────────────── */}
      <footer
        style={{
          height: 28,
          background: "#0A1520",
          borderTop: "1px solid rgba(255,255,255,0.05)",
          display: "flex",
          alignItems: "center",
          paddingInline: 20,
          gap: 20,
          flexShrink: 0,
        }}
      >
        {[
          { label: "Sample ID", val: "BIO-2026-0041" },
          { label: "Operator", val: "Dr. A. Mukherjee" },
          { label: "Protocol", val: "CRISPR-Cas12a v3.1" },
          { label: "Lab", val: "Biosensors Lab 4B" },
          { label: "Temp", val: "37.0 °C" },
        ].map(({ label, val }) => (
          <span
            key={label}
            style={{
              fontSize: 9,
              fontFamily: "'JetBrains Mono', monospace",
              color: "#334155",
            }}
          >
            {label}:{" "}
            <span style={{ color: "#475569" }}>{val}</span>
          </span>
        ))}
      </footer>
    </div>
  );
}
