export function parseJsonResponse(content = '') {
  const trimmed = content.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');

  return JSON.parse(withoutFences);
}
