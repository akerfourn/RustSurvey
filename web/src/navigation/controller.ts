export interface NavigationLocation {
  readUrl: () => string;
  replaceUrl: (url: string) => void;
}

export interface Navigation {
  url: () => string;
  change: (url: string) => string | null;
  protect: (allow: () => boolean) => () => void;
  replacePath: (expected: string, replacement: string) => boolean;
}

export function createNavigation(location: NavigationLocation): Navigation {
  let acceptedUrl = location.readUrl();
  const guards = new Set<() => boolean>();

  function change(url: string): string | null {
    if (url !== location.readUrl() || url === acceptedUrl) return null;
    for (const allow of guards) {
      if (!allow()) {
        location.replaceUrl(acceptedUrl);
        return null;
      }
    }
    acceptedUrl = url;
    return acceptedUrl;
  }
  function protect(allow: () => boolean): () => void {
    guards.add(allow);
    return () => {
      guards.delete(allow);
    };
  }
  function replacePath(expected: string, replacement: string): boolean {
    if (location.readUrl() !== acceptedUrl) return false;
    const url = new URL(acceptedUrl);
    if (url.pathname !== expected && url.pathname !== replacement) return false;
    url.pathname = replacement;
    location.replaceUrl(url.href);
    acceptedUrl = url.href;
    return true;
  }
  return { url: () => acceptedUrl, change, protect, replacePath };
}
