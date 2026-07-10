export function parseAttendeeCount(value, fallback = 1) {
  return Math.min(
    20,
    Math.max(1, Number.parseInt(value ?? String(fallback), 10) || fallback)
  );
}
