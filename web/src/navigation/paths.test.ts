import assert from "node:assert/strict";
import { test } from "node:test";
import {
  editStudyPath,
  invitationPath,
  legacyPageUrl,
  pageFromPath,
  publicStudyPath,
  resumePath,
  runPath,
} from "./paths.ts";

const origin = "https://rustsurvey.example";
const id = "00000000-0000-4000-8000-000000000001";
const resumeToken = "a".repeat(64);
const invitation = "b".repeat(64);

test("test_public_links_should_expose_the_page_path_to_http", () => {
  const run = new URL(runPath(id), origin);
  assert.equal(run.pathname, `/runs/${id}`);
  assert.equal(run.hash, "");
  assert.deepEqual(pageFromPath(run.pathname, run.hash), {
    kind: "run",
    id,
    invitationToken: undefined,
  });
  const study = new URL(publicStudyPath(id, 2), origin);
  assert.equal(study.pathname, `/studies/${id}/revisions/2`);
  assert.deepEqual(pageFromPath(study.pathname, study.hash), { kind: "study", id, revision: 2 });
  assert.deepEqual(pageFromPath(editStudyPath(id), ""), { kind: "admin", id, screen: "editor" });
});

test("test_private_links_should_keep_credentials_in_fragments_across_invitation_and_resume", () => {
  const invited = new URL(invitationPath(id, invitation), origin);
  assert.equal(invited.pathname, `/runs/${id}`);
  assert.equal(invited.search, "");
  assert.deepEqual(pageFromPath(invited.pathname, invited.hash), {
    kind: "run",
    id,
    invitationToken: invitation,
  });

  const resume = new URL(resumePath(id, resumeToken, invitation), origin);
  assert.equal(resume.pathname, "/responses");
  assert.equal(resume.search, "");
  assert.deepEqual(pageFromPath(resume.pathname, resume.hash), {
    kind: "response",
    id,
    token: resumeToken,
    invitationToken: invitation,
  });
});

test("test_legacy_links_should_open_the_same_page_with_the_query_and_secrets_preserved", () => {
  for (const [oldFragment, destination] of [
    ["#/import", "/admin/import"],
    ["#/admin/new", "/admin/new"],
    [`#/admin/edit/${id}`, editStudyPath(id)],
    [`#/studies/${id}/revisions/2`, publicStudyPath(id, 2)],
    [`#/runs/${id}`, runPath(id)],
    [`#/runs/${id}/invite/${invitation}`, invitationPath(id, invitation)],
    [`#/responses/${id}/${resumeToken}`, resumePath(id, resumeToken)],
    [
      `#/responses/${id}/${resumeToken}/invite/${invitation}`,
      resumePath(id, resumeToken, invitation),
    ],
  ] as const) {
    const old = new URL(`/?utm_source=example${oldFragment}`, origin);
    const target = new URL(destination, origin);
    target.search = old.search;
    assert.equal(legacyPageUrl(old), target.href);
  }
  assert.equal(
    legacyPageUrl(new URL(`/index.html#/responses/${id}/${resumeToken}`, origin)),
    new URL(resumePath(id, resumeToken), origin).href,
  );
});

test("test_inspection_path_should_resolve_to_the_admin_screen_and_redirect_the_old_public_path", () => {
  assert.deepEqual(pageFromPath("/admin/import", ""), {
    kind: "admin",
    screen: "import",
    id: null,
  });
  const old = new URL("/import?source=bookmark", origin);
  assert.equal(legacyPageUrl(old), `${origin}/admin/import?source=bookmark`);
});

test("test_route_reader_should_refuse_unknown_or_malformed_page_links", () => {
  assert.deepEqual(pageFromPath(runPath(id), "#invite/invalid"), { kind: "missing" });
  assert.deepEqual(pageFromPath(`/runs/${id}/extra`, ""), { kind: "missing" });
  assert.deepEqual(pageFromPath("/responses", ""), { kind: "missing" });
  assert.equal(legacyPageUrl(new URL("/#//other.example/admin", origin)), null);
});
