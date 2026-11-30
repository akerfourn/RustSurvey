import { useLayoutEffect } from "preact/hooks";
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
  if (page.kind === "admin") return <Administration id={page.id} screen={page.screen} />;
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
  const content = pageContent(page);
  let home = "/";
  let area = "Questionnaires publics";
  if (page.kind === "admin") {
    home = "/admin";
    area = "Administration";
  }
  return (
    <NavigationContext.Provider value={navigation}>
      <header className="site-header">
        <a className="brand" href={home}>
          RustSurvey
        </a>
      </header>
      <main>{content}</main>
      <footer>RustSurvey · {area}</footer>
    </NavigationContext.Provider>
  );
}
