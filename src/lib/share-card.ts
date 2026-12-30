export interface ShareCardMetric {
  label: string;
  score: number;
}

export interface ShareCardInput {
  modeLabel: string;
  title: string;
  subtitle: string;
  overallScore: number;
  metrics: ShareCardMetric[];
  highlightText: string;
  streakDays?: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = "";

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word);
        current = "";
      }
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)]
          .filter(Boolean)
          .join(" ");
        let finalLine = rest;
        while (
          finalLine.length > 3 &&
          ctx.measureText(`${finalLine}…`).width > maxWidth &&
          ctx.measureText(finalLine).width > maxWidth
        ) {
          finalLine = finalLine.slice(0, -1).trimEnd();
        }
        if (
          ctx.measureText(rest).width > maxWidth &&
          !finalLine.endsWith("…")
        ) {
          finalLine = `${finalLine}…`;
        }
        lines.push(finalLine);
        return lines;
      }
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function buildScorecardCanvas(input: ShareCardInput): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const fontFamily =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Background
  ctx.fillStyle = "#050914";
  ctx.fillRect(0, 0, W, H);

  // Subtle corner radial glows
  const navyGlow = ctx.createRadialGradient(140, 140, 40, 140, 140, 620);
  navyGlow.addColorStop(0, "rgba(22, 43, 84, 0.35)");
  navyGlow.addColorStop(1, "rgba(5, 9, 20, 0)");
  ctx.fillStyle = navyGlow;
  ctx.fillRect(0, 0, W, H);

  const goldGlow = ctx.createRadialGradient(960, 180, 40, 960, 180, 560);
  goldGlow.addColorStop(0, "rgba(201, 169, 98, 0.11)");
  goldGlow.addColorStop(1, "rgba(5, 9, 20, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, W, H);

  // Inner card frame
  drawRoundedRect(ctx, 64, 64, 952, 1222, 44);
  ctx.fillStyle = "#0C1426";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(201, 169, 98, 0.55)";
  ctx.stroke();

  // Top bar: Brand mark
  const markX = 122;
  const markY = 122;
  drawRoundedRect(ctx, markX, markY, 64, 64, 16);
  ctx.fillStyle = "#121F3B";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(201, 169, 98, 0.45)";
  ctx.stroke();

  ctx.strokeStyle = "#D8BE82";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  const barHeights = [16, 28, 36, 26, 16];
  barHeights.forEach((h, idx) => {
    const bx = markX + 16 + idx * 8;
    const by = markY + 32 - h / 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by + h);
    ctx.stroke();
  });

  ctx.fillStyle = "#F4F2EC";
  ctx.font = `800 32px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("Talk2Me", markX + 82, markY + 33);

  // Mode pill (top right)
  const pillText = input.modeLabel.toUpperCase();
  ctx.font = `700 18px ${fontFamily}`;
  const pillWidth = ctx.measureText(pillText).width + 44;
  const pillX = 958 - pillWidth;
  const pillY = 132;
  drawRoundedRect(ctx, pillX, pillY, pillWidth, 44, 22);
  ctx.fillStyle = "#14223E";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#C9A962";
  ctx.stroke();

  ctx.fillStyle = "#D8BE82";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, pillX + pillWidth / 2, pillY + 23);

  // Subtle divider line
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(122, 222);
  ctx.lineTo(958, 222);
  ctx.stroke();

  // Title + Subtitle
  ctx.fillStyle = "#F4F2EC";
  ctx.font = `800 44px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const titleLines = wrapTextLines(ctx, input.title, 800, 2);
  let y = 264;
  for (const line of titleLines) {
    ctx.fillText(line, W / 2, y);
    y += 54;
  }

  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 24px ${fontFamily}`;
  ctx.fillText(input.subtitle, W / 2, y + 10);

  // Centered Score Ring
  const ringCx = W / 2;
  const ringCy = 536;
  const ringR = 114;
  const clampedScore = Math.max(0, Math.min(100, Math.round(input.overallScore)));
  const ringColor = clampedScore >= 85 ? "#34D399" : "#D8BE82";

  ctx.beginPath();
  ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = "#16233E";
  ctx.lineWidth = 18;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    ringCx,
    ringCy,
    ringR,
    -Math.PI / 2,
    -Math.PI / 2 + (Math.PI * 2 * clampedScore) / 100
  );
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.fillStyle = ringColor;
  ctx.font = `800 84px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(clampedScore), ringCx, ringCy - 8);

  ctx.fillStyle = "#94A3B8";
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText("/ 100", ringCx, ringCy + 48);

  // 4 Metric Progress Bars
  const metricsStartX = 148;
  const metricsWidth = 784;
  let my = 716;
  const visibleMetrics = input.metrics.slice(0, 4);

  for (const m of visibleMetrics) {
    const score = Math.max(0, Math.min(100, Math.round(m.score)));
    const barColor = score >= 85 ? "#34D399" : "#D8BE82";

    ctx.fillStyle = "#E2E8F0";
    ctx.font = `700 24px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(m.label, metricsStartX, my);

    ctx.fillStyle = barColor;
    ctx.textAlign = "right";
    ctx.fillText(`${score}`, metricsStartX + metricsWidth, my);

    // Track
    drawRoundedRect(ctx, metricsStartX, my + 38, metricsWidth, 16, 8);
    ctx.fillStyle = "#16233E";
    ctx.fill();

    // Fill
    const fillW = Math.max(16, (metricsWidth * score) / 100);
    drawRoundedRect(ctx, metricsStartX, my + 38, fillW, 16, 8);
    ctx.fillStyle = barColor;
    ctx.fill();

    my += 82;
  }

  // Highlight Box
  const hlX = 122;
  const hlY = 1054;
  const hlW = 836;
  const hlH = 132;
  drawRoundedRect(ctx, hlX, hlY, hlW, hlH, 24);
  ctx.fillStyle = "#080F1E";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.stroke();

  // Champagne left bar
  drawRoundedRect(ctx, hlX + 24, hlY + 24, 5, hlH - 48, 3);
  ctx.fillStyle = "#D8BE82";
  ctx.fill();

  ctx.fillStyle = "#D8BE82";
  ctx.font = `800 16px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("HIGHLIGHT", hlX + 48, hlY + 22);

  ctx.fillStyle = "#F4F2EC";
  ctx.font = `600 22px ${fontFamily}`;
  const hlLines = wrapTextLines(ctx, input.highlightText, hlW - 84, 3);
  let hy = hlY + 48;
  for (const line of hlLines) {
    ctx.fillText(line, hlX + 48, hy);
    hy += 27;
  }

  // Footer
  ctx.textBaseline = "middle";
  const footerY = 1236;
  if (typeof input.streakDays === "number" && input.streakDays > 0) {
    ctx.fillStyle = "#D8BE82";
    ctx.font = `700 21px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillText(
      `🔥 ${input.streakDays}-day speaking streak`,
      122,
      footerY
    );
  }

  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 20px ${fontFamily}`;
  ctx.textAlign = "right";
  ctx.fillText("Practice English out loud · Talk2Me", 958, footerY);

  return canvas;
}

export async function shareOrDownloadScorecard(
  input: ShareCardInput
): Promise<"shared" | "downloaded"> {
  const canvas = buildScorecardCanvas(input);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Could not create scorecard image."));
      },
      "image/png"
    );
  });

  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const filename = `talk2me-${slug || "scorecard"}.png`;
  const file = new File([blob], filename, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: "My Talk2Me Speaking Scorecard",
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "shared";
      }
      // Otherwise fall back to download
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return "downloaded";
}

export interface ProgressCardInput {
  level: number;
  rankTitle: string;
  totalXp: number;
  currentStreak: number;
  bestStreak: number;
  totalSessions: number;
  programDaysDone: number;
  phrasebookCount: number;
  last7Active: boolean[];
  unlockedBadges: string[];
  accentLabel?: string;
}

function buildProgressCardCanvas(input: ProgressCardInput): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const fontFamily =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Background
  ctx.fillStyle = "#050914";
  ctx.fillRect(0, 0, W, H);

  const navyGlow = ctx.createRadialGradient(140, 140, 40, 140, 140, 620);
  navyGlow.addColorStop(0, "rgba(22, 43, 84, 0.35)");
  navyGlow.addColorStop(1, "rgba(5, 9, 20, 0)");
  ctx.fillStyle = navyGlow;
  ctx.fillRect(0, 0, W, H);

  const goldGlow = ctx.createRadialGradient(960, 200, 40, 960, 200, 560);
  goldGlow.addColorStop(0, "rgba(201, 169, 98, 0.12)");
  goldGlow.addColorStop(1, "rgba(5, 9, 20, 0)");
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  drawRoundedRect(ctx, 64, 64, 952, 1222, 44);
  ctx.fillStyle = "#0C1426";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(201, 169, 98, 0.55)";
  ctx.stroke();

  // Brand mark
  const markX = 122;
  const markY = 122;
  drawRoundedRect(ctx, markX, markY, 64, 64, 16);
  ctx.fillStyle = "#121F3B";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(201, 169, 98, 0.45)";
  ctx.stroke();

  ctx.strokeStyle = "#D8BE82";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  const barHeights = [16, 28, 36, 26, 16];
  barHeights.forEach((h, idx) => {
    const bx = markX + 16 + idx * 8;
    const by = markY + 32 - h / 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by + h);
    ctx.stroke();
  });

  ctx.fillStyle = "#F4F2EC";
  ctx.font = `800 32px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("Talk2Me", markX + 82, markY + 33);

  // Pill top right
  const pillText = "MY SPEAKING PROGRESS";
  ctx.font = `700 17px ${fontFamily}`;
  const pillWidth = ctx.measureText(pillText).width + 44;
  const pillX = 958 - pillWidth;
  const pillY = 132;
  drawRoundedRect(ctx, pillX, pillY, pillWidth, 44, 22);
  ctx.fillStyle = "#14223E";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#C9A962";
  ctx.stroke();
  ctx.fillStyle = "#D8BE82";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, pillX + pillWidth / 2, pillY + 23);

  // Divider
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(122, 222);
  ctx.lineTo(958, 222);
  ctx.stroke();

  // Center Level Badge Circle
  const cx = W / 2;
  const cy = 376;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.fillStyle = "#080F1E";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#D8BE82";
  ctx.stroke();

  ctx.fillStyle = "#D8BE82";
  ctx.font = `800 22px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`LEVEL ${Math.max(1, input.level)}`, cx, cy - 36);

  ctx.fillStyle = "#F4F2EC";
  ctx.font = `800 68px ${fontFamily}`;
  ctx.fillText(String(Math.max(0, Math.round(input.totalXp))), cx, cy + 12);

  ctx.fillStyle = "#94A3B8";
  ctx.font = `700 20px ${fontFamily}`;
  ctx.fillText("TOTAL XP", cx, cy + 56);

  // Rank Title + optional Active Accent subtitle
  ctx.fillStyle = "#F4F2EC";
  ctx.font = `800 42px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(input.rankTitle, cx, 504);

  if (input.accentLabel) {
    ctx.fillStyle = "#D8BE82";
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillText(`Active Accent: ${input.accentLabel}`, cx, 556);
  }

  // 30-Day Offline Program bar
  const daysDone = Math.max(0, Math.min(30, Math.round(input.programDaysDone)));
  const barX = 122;
  const barY = 592;
  const barW = 836;
  drawRoundedRect(ctx, barX, barY, barW, 104, 24);
  ctx.fillStyle = "#080F1E";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(201, 169, 98, 0.35)";
  ctx.stroke();

  ctx.fillStyle = "#D8BE82";
  ctx.font = `800 20px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("30-DAY OFFLINE PROGRAM", barX + 28, barY + 22);

  ctx.fillStyle = "#F4F2EC";
  ctx.font = `800 22px ${fontFamily}`;
  ctx.textAlign = "right";
  ctx.fillText(`${daysDone} / 30 Days`, barX + barW - 28, barY + 20);

  drawRoundedRect(ctx, barX + 28, barY + 60, barW - 56, 20, 10);
  ctx.fillStyle = "#16233E";
  ctx.fill();

  const progFillW =
    daysDone > 0 ? Math.max(20, ((barW - 56) * daysDone) / 30) : 0;
  if (progFillW > 0) {
    drawRoundedRect(ctx, barX + 28, barY + 60, progFillW, 20, 10);
    ctx.fillStyle = daysDone >= 30 ? "#34D399" : "#D8BE82";
    ctx.fill();
  }

  // 2x2 Stat Tiles
  const stats = [
    {
      label: "CURRENT STREAK",
      value: `${Math.max(0, input.currentStreak)}d`,
      color: "#E87A3E",
    },
    {
      label: "BEST STREAK",
      value: `${Math.max(0, input.bestStreak)}d`,
      color: "#D8BE82",
    },
    {
      label: "TOTAL SESSIONS",
      value: String(Math.max(0, input.totalSessions)),
      color: "#F4F2EC",
    },
    {
      label: "SAVED PHRASES",
      value: String(Math.max(0, input.phrasebookCount)),
      color: "#34D399",
    },
  ];
  const tileW = 406;
  const tileH = 128;
  const tileGap = 24;
  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = 122 + col * (tileW + tileGap);
    const ty = 724 + row * (tileH + tileGap);
    drawRoundedRect(ctx, tx, ty, tileW, tileH, 24);
    ctx.fillStyle = "#080F1E";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.stroke();

    ctx.fillStyle = st.color;
    ctx.font = `800 46px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(st.value, tx + tileW / 2, ty + 50);

    ctx.fillStyle = "#94A3B8";
    ctx.font = `700 16px ${fontFamily}`;
    ctx.fillText(st.label, tx + tileW / 2, ty + 96);
  });

  // Last 7 Days Dots
  ctx.fillStyle = "#D8BE82";
  ctx.font = `800 18px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("LAST 7 DAYS", 122, 1028);

  const dots = input.last7Active.slice(-7);
  while (dots.length < 7) dots.unshift(false);
  const dotRadius = 26;
  const dotSpacing = 122;
  dots.forEach((active, idx) => {
    const dx = 174 + idx * dotSpacing;
    const dy = 1094;
    ctx.beginPath();
    ctx.arc(dx, dy, dotRadius, 0, Math.PI * 2);
    ctx.fillStyle = active ? "#34D399" : "#121F3B";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? "#6EE7B7" : "rgba(148, 163, 184, 0.25)";
    ctx.stroke();
    if (active) {
      ctx.fillStyle = "#050914";
      ctx.font = `800 24px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✓", dx, dy + 1);
    }
  });

  // Badges Strip
  const badgeLine =
    input.unlockedBadges.length > 0
      ? input.unlockedBadges.slice(0, 6).join("  ·  ")
      : "Keep practicing daily to unlock your first milestone badge!";
  ctx.fillStyle = input.unlockedBadges.length > 0 ? "#E2CB92" : "#94A3B8";
  ctx.font = `700 20px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const bLines = wrapTextLines(ctx, badgeLine, 820, 2);
  let by = 1164;
  for (const line of bLines) {
    ctx.fillText(line, cx, by);
    by += 26;
  }

  // Footer
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(122, 1212);
  ctx.lineTo(958, 1212);
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.fillStyle = "#D8BE82";
  ctx.font = `700 21px ${fontFamily}`;
  ctx.textAlign = "left";
  ctx.fillText("talk2me-self.vercel.app", 122, 1248);

  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 20px ${fontFamily}`;
  ctx.textAlign = "right";
  ctx.fillText("Free Offline English Practice", 958, 1248);

  return canvas;
}

export async function shareOrDownloadProgressCard(
  input: ProgressCardInput
): Promise<"shared" | "downloaded"> {
  const canvas = buildProgressCardCanvas(input);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Could not create progress card image."));
      },
      "image/png"
    );
  });

  const filename = `talk2me-progress-lv${Math.max(1, input.level)}.png`;
  const file = new File([blob], filename, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: "My Talk2Me English Progress",
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "shared";
      }
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return "downloaded";
}
