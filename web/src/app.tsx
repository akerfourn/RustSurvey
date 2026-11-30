import { useLayoutEffect } from "preact/hooks";
import { LssPreview } from "./LssPreview.tsx";
import { Catalogue } from "./authoring/Catalogue.tsx";
import { Administration } from "./authoring/Administration.tsx";
import { PublicStudy } from "./authoring/PublicStudy.tsx";
import { RunStart } from "./collection/RunStart.tsx";
import { Participation } from "./collection/Participation.tsx";
import { NavigationContext } from "./navigation/context.ts";
import { legacyPageUrl, pageFromPath, type Page } from "./navigation/paths.ts";
import { usePageUrl } from "./navigation/usePageUrl.ts";

function pageContent(page: Page) {
  if (page.kind === "catalogue") return <Catalogue />;
  if (page.kind === "admin") return <Administration id={page.id} editing={page.editing} />;
  if (page.kind === "study")
    return (
      <PublicStudy key={`${page.id}:${page.revision}`} id={page.id} revision={page.revision} />
    );
  if (page.kind === "run") return <RunStart id={page.id} invitationToken={page.invitationToken} />;
  if (page.kind === "response")
    return (
      <Participation
        key={`${page.id}:${page.token}:${page.invitationToken}`}
        id={page.id}
        token={page.token}
        invitationToken={page.invitationToken}
      />
    );
  return (
    <section className="panel">
      <h1>Page introuvable</h1>
      <a href="/">Retour aux questionnaires</a>
    </section>
  );
}

export function App() {
  const { url, navigation } = usePageUrl();
  const address = new URL(url);
  const legacy = legacyPageUrl(address);
  useLayoutEffect(() => {
    if (legacy !== null && window.location.href === url) window.location.replace(legacy);
  }, [legacy, url]);
  if (legacy !== null) return <p role="status">Ouverture de la page…</p>;

  const page = pageFromPath(address.pathname, address.hash);
  if (page.kind === "import")
    return (
      <NavigationContext.Provider value={navigation}>
        <LssPreview />
      </NavigationContext.Provider>
    );
  const content = pageContent(page);
  return (
    <NavigationContext.Provider value={navigation}>
      <header className="site-header">
        <a className="brand" href="/">
          RustSurvey
        </a>
        <nav className="workspace-nav" aria-label="Navigation principale">
          <a href="/">Questionnaires</a>
          <a href="/import">Essayer un LSS</a>
          <a href="/admin">Administration</a>
        </nav>
      </header>
      <main>{content}</main>
      <footer>RustSurvey · Éditeur et questionnaires publics</footer>
    </NavigationContext.Provider>
  );
}
