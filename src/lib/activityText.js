// Format older API records for display without changing the underlying history.
export function activityText(value) {
  if (typeof value !== 'string') return value
  return value
    .replace(/(\d)\s*[\u{2012}-\u{2015}]\s*(?=\d)/gu, '$1 to ')
    .replace(/\s*[\u{2012}-\u{2015}]\s*/gu, ' ')
    .trim()
}
