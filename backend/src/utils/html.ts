export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function imgTag(filename: string, alt: string): string {
  return `<img src="${escapeHtml(filename)}" alt="${escapeHtml(alt)}">`;
}
