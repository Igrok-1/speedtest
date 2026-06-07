"use client";
import { useState, useRef, useEffect } from "react";

const TEST_DURATION = 10;
const CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_SPEED = 1000;

export default function SpeedTest() {
  const [testing, setTesting] = useState(false);
  const [stage, setStage] = useState("idle");
  const [displaySpeed, setDisplaySpeed] = useState(0);
  const [realSpeed, setRealSpeed] = useState(0);
  const [ping, setPing] = useState(null);
  const [downloadAvg, setDownloadAvg] = useState(null);
  const [uploadSpeed, setUploadSpeed] = useState(null);
  const [timeLeft, setTimeLeft] = useState(TEST_DURATION);
  const [error, setError] = useState(null);
  const [peakSpeed, setPeakSpeed] = useState(0);

  const intervalRef = useRef(null);
  const animationRef = useRef(null);
  const speedsRef = useRef([]);
  const targetSpeedRef = useRef(0);

  useEffect(() => {
    if (!testing || stage !== "download") return;
    let currentDisplay = displaySpeed;
    const step = () => {
      const diff = targetSpeedRef.current - currentDisplay;
      if (Math.abs(diff) < 0.5) {
        currentDisplay = targetSpeedRef.current;
        setDisplaySpeed(currentDisplay);
        animationRef.current = requestAnimationFrame(step);
        return;
      }
      currentDisplay += diff * 0.15;
      setDisplaySpeed(currentDisplay);
      animationRef.current = requestAnimationFrame(step);
    };
    animationRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animationRef.current);
  }, [testing, stage, displaySpeed]);

  useEffect(() => {
    targetSpeedRef.current = realSpeed;
  }, [realSpeed]);

  // Прямой пинг к Cloudflare (без прокси)
  const measurePing = async () => {
    const start = performance.now();
    await fetch("https://speed.cloudflare.com/__up?bytes=0", {
      method: "POST",
      mode: "cors",
      cache: "no-store",
    });
    const end = performance.now();
    return end - start;
  };

  const measureDownload = async () => {
    const start = performance.now();
    const res = await fetch(`https://speed.cloudflare.com/__down?bytes=${CHUNK_SIZE}`, {
      cache: "no-store",
    });
    await res.arrayBuffer();
    const end = performance.now();
    const durationSec = (end - start) / 1000;
    const bits = CHUNK_SIZE * 8;
    return bits / durationSec / 1_000_000;
  };

  const measureUpload = async () => {
  const chunkSize = 2 * 1024 * 1024; // 2 MB per request
  const concurrency = 4;             // 4 parallel requests
  const payload = new Uint8Array(chunkSize);
  
  const start = performance.now();
  const promises = [];
  for (let i = 0; i < concurrency; i++) {
    promises.push(
      fetch("https://speed.cloudflare.com/__up", {
        method: "POST",
        body: payload,
        mode: "cors",
        cache: "no-store",
      })
    );
  }
  await Promise.all(promises);
  const end = performance.now();
  
  const durationSec = (end - start) / 1000;
  const totalBits = chunkSize * 8 * concurrency;
  const mbps = totalBits / durationSec / 1_000_000;
  return mbps;
};

  const runFullTest = async () => {
    if (testing) return;
    setTesting(true);
    setError(null);
    setPing(null);
    setDownloadAvg(null);
    setUploadSpeed(null);
    setRealSpeed(0);
    setDisplaySpeed(0);
    setPeakSpeed(0);
    setTimeLeft(TEST_DURATION);
    speedsRef.current = [];

    try {
      setStage("ping");
      const p = await measurePing();
      setPing(p);
      await new Promise(r => setTimeout(r, 300));

      setStage("download");
      let remaining = TEST_DURATION;
      const downloadTick = async () => {
        if (remaining <= 0) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          const total = speedsRef.current.reduce((a, b) => a + b, 0);
          const avg = speedsRef.current.length ? total / speedsRef.current.length : 0;
          setDownloadAvg(avg);
          setStage("upload");
          let uploadRemaining = TEST_DURATION;
          let uploadSpeeds = [];

          const uploadTick = async () => {
            if (uploadRemaining <= 0) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
              const totalUp = uploadSpeeds.reduce((a, b) => a + b, 0);
              const avgUp = uploadSpeeds.length ? totalUp / uploadSpeeds.length : 0;
              setUploadSpeed(avgUp);
              setTesting(false);
              setStage("idle");
              setRealSpeed(0);
              setDisplaySpeed(0);
              return;
            }
            try {
              const speed = await measureUpload();
              uploadSpeeds.push(speed);
              uploadRemaining--;
              setTimeLeft(uploadRemaining);
            } catch (err) {
              setError("Upload failed");
              clearInterval(intervalRef.current);
              setTesting(false);
              setStage("idle");
            }
          };
          await uploadTick();
          intervalRef.current = setInterval(uploadTick, 1000);
          return;
        }
        try {
          const speed = await measureDownload();
          speedsRef.current.push(speed);
          setRealSpeed(speed);
          setPeakSpeed(prev => Math.max(prev, speed));
          remaining--;
          setTimeLeft(remaining);
        } catch (err) {
          setError("Download failed");
          clearInterval(intervalRef.current);
          setTesting(false);
          setStage("idle");
        }
      };
      await downloadTick();
      intervalRef.current = setInterval(downloadTick, 1000);
    } catch (err) {
      setError("Ping failed");
      setTesting(false);
      setStage("idle");
    }
  };

  const cancelTest = () => {
    clearInterval(intervalRef.current);
    setTesting(false);
    setStage("idle");
    setRealSpeed(0);
    setDisplaySpeed(0);
  };

  const speedPercent = Math.min((displaySpeed / MAX_SPEED) * 100, 100);

  const styles = {
    container: { display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", backgroundColor: "#0a0a0a", fontFamily: "system-ui, sans-serif", padding: "20px" },
    card: { backgroundColor: "#1a1a1a", padding: "2rem", width: "100%", color: "#e0e0e0" },
    title: { textAlign: "center", fontSize: "2rem", fontWeight: "600", marginBottom: "1.5rem", color: "#ccc" },
    speedArea: { textAlign: "center", marginBottom: "2rem" },
    currentSpeedValue: { fontSize: "5rem", fontWeight: "700", color: "#fff", lineHeight: "1.2" },
    currentSpeedUnit: { fontSize: "1.5rem", fontWeight: "400", color: "#aaa" },
    speedLabel: { fontSize: "0.9rem", color: "#888", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "0.5rem" },
    progressBarBg: { backgroundColor: "#333", height: "8px", margin: "1rem 0 0.5rem" },
    progressFill: { width: `${speedPercent}%`, backgroundColor: "#aaa", height: "100%", transition: "width 0.05s linear" },
    speedMarks: { display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "#666", marginTop: "0.25rem" },
    metricsRow: { display: "flex", justifyContent: "space-between", gap: "1rem", marginBottom: "2rem", flexWrap: "wrap" },
    metricCard: { flex: 1, backgroundColor: "#252525", padding: "1rem", textAlign: "center" },
    metricLabel: { fontSize: "0.8rem", color: "#aaa", textTransform: "uppercase", marginBottom: "0.25rem" },
    metricValue: { fontSize: "1.4rem", fontWeight: "600", color: "#fff" },
    metricUnit: { fontSize: "0.7rem", color: "#aaa" },
    button: { width: "100%", backgroundColor: "#333", color: "#fff", padding: "1rem", fontSize: "1.2rem", fontWeight: "600", border: "none", cursor: "pointer", marginBottom: "1rem" },
    error: { backgroundColor: "#2a1a1a", color: "#ff8a8a", padding: "0.75rem", textAlign: "center", fontSize: "0.9rem", marginBottom: "1rem" },
    copyright: { textAlign: "center", fontSize: "0.7rem", color: "#555", borderTop: "1px solid #2a2a2a", paddingTop: "1rem", marginTop: "0.5rem" },
    stageBadge: { textAlign: "center", fontSize: "0.8rem", color: "#aaa", marginBottom: "0.5rem", textTransform: "uppercase" },
  };

  const getStageText = () => {
    if (stage === "ping") return "MEASURING PING...";
    if (stage === "download") return `DOWNLOADING... ${timeLeft}S LEFT`;
    if (stage === "upload") return `UPLOADING... ${timeLeft}S LEFT`;
    return "";
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>SPEEDTEST</h1>
        <div style={styles.speedArea}>
          <div style={styles.speedLabel}>CURRENT DOWNLOAD SPEED</div>
          <div style={styles.currentSpeedValue}>
            {displaySpeed.toFixed(1)} <span style={styles.currentSpeedUnit}>Mbps</span>
          </div>
          <div style={styles.progressBarBg}><div style={styles.progressFill} /></div>
          <div style={styles.speedMarks}><span>0</span><span>250</span><span>500</span><span>750</span><span>1000+</span></div>
        </div>
        {testing && <div style={styles.stageBadge}>{getStageText()}</div>}
        <div style={styles.metricsRow}>
          <div style={styles.metricCard}>
            <div style={styles.metricLabel}>PING</div>
            <div style={styles.metricValue}>{ping !== null ? `${ping.toFixed(0)}` : "—"}<span style={styles.metricUnit}> ms</span></div>
          </div>
          <div style={styles.metricCard}>
            <div style={styles.metricLabel}>DOWNLOAD AVG</div>
            <div style={styles.metricValue}>{downloadAvg !== null ? `${downloadAvg.toFixed(1)}` : "—"}<span style={styles.metricUnit}> Mbps</span></div>
          </div>
          <div style={styles.metricCard}>
            <div style={styles.metricLabel}>UPLOAD</div>
            <div style={styles.metricValue}>{uploadSpeed !== null ? `${uploadSpeed.toFixed(1)}` : "—"}<span style={styles.metricUnit}> Mbps</span></div>
          </div>
          <div style={styles.metricCard}>
            <div style={styles.metricLabel}>PEAK</div>
            <div style={styles.metricValue}>{peakSpeed > 0 ? `${peakSpeed.toFixed(1)}` : "—"}<span style={styles.metricUnit}> Mbps</span></div>
          </div>
        </div>
        {error && <div style={styles.error}>{error}</div>}
        <button onClick={testing ? cancelTest : runFullTest} style={styles.button}>
          {testing ? "CANCEL TEST" : "START 10s TEST"}
        </button>
        <div style={styles.copyright}>© 2026 Speedtest • Monochrome • Direct Cloudflare (CORS disabled)</div>
      </div>
    </div>
  );
}