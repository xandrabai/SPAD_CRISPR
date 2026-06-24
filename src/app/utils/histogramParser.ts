/**
 * Histogram Parser Utility
 * 
 * Parses SPAD/Fluorescence system histogram TXT files.
 * 
 * File Format:
 * - Header (2 bytes): 0xE77E (little-endian)
 * - OP_CODE (2 bytes): 0x4005 (little-endian)
 * - Length (2 bytes): payload length
 * - Data (N bytes): payload
 * - Checksum (1 byte): checksum value
 * 
 * For OP_CODE 0x4005:
 * - First 7680 bytes are histogram bins
 * - Each bin = 2 bytes (little-endian)
 * - Use first 3840 bins only
 * - Value = lowByte + (highByte * 256)
 */

export interface HistogramPoint {
  bin: number;
  count: number;
}

const EXPECTED_HEADER = 0xe77e;
const EXPECTED_OP_CODE = 0x4005;
const HISTOGRAM_BYTE_LENGTH = 7680;
const HISTOGRAM_BIN_COUNT = 3840;
const BYTES_PER_BIN = 2;
const HEADER_SIZE = 6; // Header (2) + OP_CODE (2) + Length (2)

/**
 * Parse hexadecimal string into bytes
 * Expects space-separated hex values: "7E E7 05 40 08 20 ..."
 */
function hexStringToBytes(hexString: string): Uint8Array {
  const tokens = hexString.trim().split(/\s+/);
  const bytes = new Uint8Array(tokens.length);
  
  for (let i = 0; i < tokens.length; i++) {
    const hex = tokens[i];
    if (!/^[0-9A-Fa-f]{2}$/.test(hex)) {
      throw new Error(`Invalid hexadecimal value at position ${i}: "${hex}". Expected 2-digit hex.`);
    }
    bytes[i] = parseInt(hex, 16);
  }
  
  return bytes;
}

/**
 * Read little-endian 16-bit unsigned integer
 */
function readUint16LE(bytes: Uint8Array, offset: number): number {
  if (offset + 2 > bytes.length) {
    throw new Error(`Insufficient data to read uint16 at offset ${offset}`);
  }
  const low = bytes[offset];
  const high = bytes[offset + 1];
  return low + (high << 8);
}

/**
 * Parse histogram file and extract bin counts
 * 
 * @param fileText - Raw file text with space-separated hex values
 * @returns Array of histogram bins with bin index and photon count
 * @throws Error if file format is invalid or insufficient data
 */
export function parseHistogramFile(fileText: string): HistogramPoint[] {
  try {
    // Convert hex string to bytes
    const bytes = hexStringToBytes(fileText);
    
    // Validate minimum file size
    // Header (6) + Histogram data (7680) + Checksum (1) = 7687 bytes minimum
    if (bytes.length < HEADER_SIZE + 1) {
      throw new Error(`File too short. Expected at least ${HEADER_SIZE + 1} bytes, got ${bytes.length}`);
    }
    
    // Validate header
    const header = readUint16LE(bytes, 0);
    if (header !== EXPECTED_HEADER) {
      throw new Error(
        `Invalid histogram header. Expected 0x${EXPECTED_HEADER.toString(16).toUpperCase()}, ` +
        `got 0x${header.toString(16).toUpperCase()}`
      );
    }
    
    // Validate OP_CODE
    const opCode = readUint16LE(bytes, 2);
    if (opCode !== EXPECTED_OP_CODE) {
      throw new Error(
        `Unsupported OP_CODE. Expected 0x${EXPECTED_OP_CODE.toString(16).toUpperCase()}, ` +
        `got 0x${opCode.toString(16).toUpperCase()}`
      );
    }
    
    // Read payload length
    const payloadLength = readUint16LE(bytes, 4);
    
    // Verify sufficient histogram data is present
    if (bytes.length < HEADER_SIZE + HISTOGRAM_BYTE_LENGTH) {
      throw new Error(
        `Insufficient histogram data. Expected ${HISTOGRAM_BYTE_LENGTH} bytes of histogram, ` +
        `got ${Math.max(0, bytes.length - HEADER_SIZE)} bytes`
      );
    }
    
    // Extract histogram bins from payload
    const histogramData: HistogramPoint[] = [];
    const payloadStart = HEADER_SIZE;
    let maxValue = 0;
    let minValue = Infinity;
    
    for (let bin = 0; bin < HISTOGRAM_BIN_COUNT; bin++) {
      const byteOffset = payloadStart + bin * BYTES_PER_BIN;
      const lowByte = bytes[byteOffset];
      const highByte = bytes[byteOffset + 1];
      const count = lowByte + (highByte * 256);
      
      maxValue = Math.max(maxValue, count);
      minValue = Math.min(minValue, count);
      
      histogramData.push({
        bin,
        count,
      });
    }
    
    // Log parser output for debugging
    console.log("🔍 [histogramParser] Parsing complete:", {
      binsExtracted: histogramData.length,
      maxValue,
      minValue,
      expectedMax: 65535,
      exceedsUint16: maxValue > 65535,
      firstBin: histogramData[0],
      lastBin: histogramData[histogramData.length - 1],
      sample: histogramData.slice(1900, 1910), // Middle bins
    });
    
    return histogramData;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to parse histogram file: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Compute histogram statistics
 */
export interface HistogramStats {
  totalCounts: number;
  peakBin: number;
  peakCount: number;
  meanCount: number;
  binCount: number;
}

export function computeHistogramStats(histogram: HistogramPoint[]): HistogramStats {
  if (histogram.length === 0) {
    return {
      totalCounts: 0,
      peakBin: 0,
      peakCount: 0,
      meanCount: 0,
      binCount: 0,
    };
  }
  
  let totalCounts = 0;
  let peakBin = 0;
  let peakCount = 0;
  
  for (const point of histogram) {
    totalCounts += point.count;
    if (point.count > peakCount) {
      peakCount = point.count;
      peakBin = point.bin;
    }
  }
  
  const meanCount = histogram.length > 0 ? totalCounts / histogram.length : 0;
  
  return {
    totalCounts,
    peakBin,
    peakCount,
    meanCount,
    binCount: histogram.length,
  };
}
