/**
 * HistogramUpload Component
 * 
 * Handles histogram file upload via drag-and-drop or click-to-upload.
 * Displays upload status and validation errors.
 */

import { useRef, useState } from "react";
import { Upload, AlertCircle, CheckCircle, X } from "lucide-react";
import { parseHistogramFile, HistogramPoint } from "../utils/histogramParser";

interface HistogramUploadProps {
  onHistogramLoad: (histogram: HistogramPoint[]) => void;
  onError?: (error: string) => void;
}

type UploadStatus = "idle" | "loading" | "success" | "error";

export const HistogramUpload: React.FC<HistogramUploadProps> = ({
  onHistogramLoad,
  onError,
}) => {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [fileName, setFileName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    // Validate file type
    if (!file.name.endsWith(".txt")) {
      const error = "Invalid file type. Please upload a .txt file.";
      setStatus("error");
      setErrorMessage(error);
      onError?.(error);
      return;
    }

    setStatus("loading");
    setFileName(file.name);
    setErrorMessage("");

    try {
      const fileText = await file.text();
      console.log("📤 [HistogramUpload] File read, parsing:", {
        fileName: file.name,
        textLength: fileText.length,
        firstChars: fileText.substring(0, 50),
      });
      const histogram = parseHistogramFile(fileText);
      console.log("📤 [HistogramUpload] Parse successful:", {
        histogramLength: histogram.length,
        first5Bins: histogram.slice(0, 5),
      });
      
      setStatus("success");
      setFileName(file.name);
      onHistogramLoad(histogram);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error occurred";
      setStatus("error");
      setErrorMessage(errorMsg);
      onError?.(errorMsg);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleReset = () => {
    setStatus("idle");
    setFileName(null);
    setErrorMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const statusColors = {
    idle: { border: "rgba(255,255,255,0.1)", bg: "rgba(255,255,255,0.02)" },
    loading: {
      border: "rgba(245,158,11,0.3)",
      bg: "rgba(245,158,11,0.08)",
    },
    success: {
      border: "rgba(34,197,94,0.3)",
      bg: "rgba(34,197,94,0.08)",
    },
    error: {
      border: "rgba(239,68,68,0.3)",
      bg: "rgba(239,68,68,0.08)",
    },
  };

  return (
    <div
      style={{
        borderRadius: 12,
        border: `1px solid ${statusColors[status].border}`,
        background: statusColors[status].bg,
        padding: 16,
        transition: "all 0.3s ease",
      }}
    >
      {status === "idle" ? (
        <div
          onClick={handleClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            padding: 20,
            borderRadius: 8,
            border: `2px dashed ${
              isDragging ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.15)"
            }`,
            transition: "all 0.2s ease",
            background: isDragging ? "rgba(59,130,246,0.04)" : "transparent",
          }}
        >
          <Upload
            size={24}
            color={isDragging ? "#3B82F6" : "#64748B"}
            style={{ transition: "color 0.2s ease" }}
          />
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: 13, fontWeight: 500, color: "#E2E8F0", marginBottom: 4 }}>
              Drag histogram file here or click to upload
            </p>
            <p style={{ fontSize: 11, color: "#64748B" }}>
              Supports .txt files with hex histogram data
            </p>
          </div>
        </div>
      ) : status === "success" ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CheckCircle size={20} color="#22C55E" />
            <div>
              <p style={{ fontSize: 12, fontWeight: 500, color: "#E2E8F0" }}>
                {fileName}
              </p>
              <p style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
                Histogram loaded successfully
              </p>
            </div>
          </div>
          <button
            onClick={handleReset}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              padding: 4,
              color: "#94A3B8",
              transition: "color 0.2s ease",
            }}
            onMouseEnter={(e) => {
              (e.target as HTMLButtonElement).style.color = "#E2E8F0";
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLButtonElement).style.color = "#94A3B8";
            }}
          >
            <X size={18} />
          </button>
        </div>
      ) : status === "loading" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 16,
              height: 16,
              borderRadius: "50%",
              border: "2px solid rgba(245,158,11,0.2)",
              borderTop: "2px solid #F59E0B",
              animation: "spin 0.6s linear infinite",
            }}
          />
          <p style={{ fontSize: 12, color: "#E2E8F0" }}>
            Parsing histogram...
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <AlertCircle size={18} color="#EF4444" style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            <p style={{ fontSize: 12, fontWeight: 500, color: "#E2E8F0", marginBottom: 4 }}>
              {fileName}
            </p>
            <p style={{ fontSize: 11, color: "#F87171", lineHeight: 1.4 }}>
              {errorMessage}
            </p>
            <button
              onClick={handleReset}
              style={{
                marginTop: 8,
                background: "rgba(239,68,68,0.1)",
                border: "1px solid rgba(239,68,68,0.3)",
                color: "#F87171",
                padding: "6px 12px",
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 500,
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                (e.target as HTMLButtonElement).style.background = "rgba(239,68,68,0.15)";
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLButtonElement).style.background = "rgba(239,68,68,0.1)";
              }}
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt"
        onChange={handleInputChange}
        style={{ display: "none" }}
        aria-label="Upload histogram file"
      />

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
