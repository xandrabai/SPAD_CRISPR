/**
 * PulsingDot Component
 * Reusable animated pulsing indicator
 */

interface PulsingDotProps {
  color?: string;
}

export const PulsingDot: React.FC<PulsingDotProps> = ({ color = "#F59E0B" }) => (
  <span style={{ position: "relative", display: "inline-flex", width: 10, height: 10 }}>
    <span
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: "50%",
        background: color,
        opacity: 0.6,
        animation: "ping 1.5s cubic-bezier(0,0,0.2,1) infinite",
      }}
    />
    <span
      style={{
        position: "relative",
        borderRadius: "50%",
        background: color,
        width: "100%",
        height: "100%",
      }}
    />
  </span>
);
