const ID = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const TOKEN = "[a-f0-9]{64}";
const STUDY = new RegExp(`^/studies/(${ID})(?:/revisions/([1-9][0-9]{0,8}))?$`);
const EDIT = new RegExp(`^/admin/edit/(${ID})$`);
const RUN = new RegExp(`^/runs/(${ID})$`);
const INVITATION = new RegExp(`^#invite/(${TOKEN})$`);
const RESUME = new RegExp(`^#(${ID})/(${TOKEN})(?:/invite/(${TOKEN}))?$`);
const LEGACY_INVITATION = new RegExp(`^/runs/(${ID})/invite/(${TOKEN})$`);

export type Page =
  | { kind: "catalogue" | "missing" }
  | { kind: "admin"; screen: "catalogue" | "import" | "editor"; id: string | null }
  | { kind: "study"; id: string; revision: number | null }
  | { kind: "run"; id: string; invitationToken: string | undefined }
  | { kind: "response"; id: string; token: string; invitationToken: string | undefined };

export function publicStudyPath(id: string, revision: number | null = null): string {
  const path = `/studies/${encodeURIComponent(id)}`;
  if (revision === null) return path;
  return `${path}/revisions/${revision}`;
}

export function editStudyPath(id: string): string {
  return `/admin/edit/${encodeURIComponent(id)}`;
}

export function runPath(id: string): string {
  return `/runs/${encodeURIComponent(id)}`;
}

export function invitationPath(id: string, token: string): string {
  return `${runPath(id)}#invite/${encodeURIComponent(token)}`;
}

export function resumePath(id: string, token: string, invitationToken?: string): string {
  const path = `/responses#${encodeURIComponent(id)}/${encodeURIComponent(token)}`;
  if (invitationToken === undefined) return path;
  return `${path}/invite/${encodeURIComponent(invitationToken)}`;
}

function isHomePath(path: string): boolean {
  return path === "/" || path === "/index.html";
}

export function pageFromPath(path: string, fragment: string): Page {
  if (isHomePath(path) && (!fragment.startsWith("#/") || fragment === "#/"))
    return { kind: "catalogue" };
  if (path === "/admin") return { kind: "admin", screen: "catalogue", id: null };
  if (path === "/admin/import") return { kind: "admin", screen: "import", id: null };
  if (path === "/admin/new") return { kind: "admin", screen: "editor", id: null };
  const edit = EDIT.exec(path);
  if (edit !== null) return { kind: "admin", screen: "editor", id: edit[1]! };
  const study = STUDY.exec(path);
  if (study !== null) {
    const revision = study[2] === undefined ? null : Number(study[2]);
    return { kind: "study", id: study[1]!, revision };
  }
  const run = RUN.exec(path);
  if (run !== null) {
    const invitation = INVITATION.exec(fragment);
    if (invitation === null && fragment.startsWith("#invite/")) return { kind: "missing" };
    return { kind: "run", id: run[1]!, invitationToken: invitation?.[1] };
  }
  if (path === "/responses") {
    const response = RESUME.exec(fragment);
    if (response !== null)
      return {
        kind: "response",
        id: response[1]!,
        token: response[2]!,
        invitationToken: response[3],
      };
  }
  return { kind: "missing" };
}

function legacyDestination(path: string): string | null {
  if (path === "/import") return "/admin/import";
  const invitation = LEGACY_INVITATION.exec(path);
  if (invitation !== null) return invitationPath(invitation[1]!, invitation[2]!);

  const responsePrefix = "/responses/";
  if (path.startsWith(responsePrefix)) {
    const fragment = `#${path.slice(responsePrefix.length)}`;
    if (RESUME.test(fragment)) return `/responses${fragment}`;
    return null;
  }
  if (path !== "/" && pageFromPath(path, "").kind !== "missing") return path;
  return null;
}

export function legacyPageUrl(url: URL): string | null {
  let destination: string | null = null;
  if (url.pathname === "/import") destination = "/admin/import";
  else if (isHomePath(url.pathname) && url.hash.startsWith("#/"))
    destination = legacyDestination(url.hash.slice(1));
  if (destination === null) return null;

  const target = new URL(destination, url.origin);
  target.search = url.search;
  return target.href;
}
