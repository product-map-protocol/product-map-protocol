const UNIT_MS = { second: 1_000, minute: 60_000, hour: 3_600_000, day: 86_400_000 } as const;

export function durationMs(duration: string): number {
  const [count, unit] = duration.split(" ");
  return Number(count) * UNIT_MS[unit!.replace(/s$/, "") as keyof typeof UNIT_MS];
}

export function timestampMs(timestamp: string): number {
  return Date.parse(timestamp);
}

export function parentOf(id: string): string | undefined {
  const cut = id.lastIndexOf("/");
  return cut === -1 ? undefined : id.slice(0, cut);
}

export function linkKey(link: { from: string; kind: string; to: string }): string {
  return `${link.from} ${link.kind} ${link.to}`;
}
