export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function formatDate(input: string | Date | null | undefined, locale = "en-US") {
  if (!input) {
    return "Not recorded";
  }

  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric"
  }).format(date);
}

export function daysSince(input: string | Date | null | undefined) {
  if (!input) {
    return 99;
  }

  const date = typeof input === "string" ? new Date(input) : input;
  const diff = Date.now() - date.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function splitTags(value: string | null | undefined) {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
