export interface ResetTimeInfo {
  localTime: string;
  shortTime: string;
  countdown: string;
  fullText: string;
}

export function formatResetTimeInfo(
  resetAtIso: string | null | undefined,
  nowMs = Date.now()
): ResetTimeInfo | null {
  if (!resetAtIso) return null;
  const targetMs = Date.parse(resetAtIso);
  if (!Number.isFinite(targetMs)) return null;

  const target = new Date(targetMs);
  const now = new Date(nowMs);

  let shortTime: string;
  try {
    shortTime = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(target);
  } catch {
    shortTime = target.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const sameLocalDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();

  const localTime = `${shortTime} ${sameLocalDay ? "today" : "tomorrow"}`;

  const diffMs = targetMs - nowMs;
  let countdown: string;
  if (diffMs <= 0) {
    countdown = "shortly";
  } else {
    const totalMinutes = Math.ceil(diffMs / 60_000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0 && minutes > 0) {
      countdown = `in ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      countdown = `in ${hours}h`;
    } else {
      countdown = `in ${Math.max(1, minutes)}m`;
    }
  }

  return {
    localTime,
    shortTime,
    countdown,
    fullText: `${localTime} (${countdown})`,
  };
}
