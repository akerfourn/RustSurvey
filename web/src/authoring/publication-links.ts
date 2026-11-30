export function publicMediaPath(id: string, revision: number): string {
  return `/api/studies/${encodeURIComponent(id)}/revisions/${revision}/media`;
}
