import { useLayoutEffect, useState } from "preact/hooks";
import { createNavigation, type Navigation } from "./controller.ts";

export function usePageUrl(): { url: string; navigation: Navigation } {
  const [navigation] = useState(() =>
    createNavigation({
      readUrl: () => window.location.href,
      replaceUrl: (url) => window.history.replaceState(window.history.state, "", url),
    }),
  );
  const [url, setUrl] = useState(navigation.url);
  useLayoutEffect(() => {
    function handleFragmentChange(event: HashChangeEvent): void {
      const next = navigation.change(event.newURL);
      if (next !== null) setUrl(next);
    }
    window.addEventListener("hashchange", handleFragmentChange);
    return () => window.removeEventListener("hashchange", handleFragmentChange);
  }, [navigation]);
  return { url, navigation };
}
