import assert from "node:assert/strict";
import { test } from "node:test";
import { createNavigation } from "./controller.ts";
import { publicStudyPath, resumePath } from "./paths.ts";

const origin = "https://rustsurvey.example";
const id = "00000000-0000-4000-8000-000000000001";
const response = resumePath(id, "a".repeat(64));
const otherResponse = resumePath("00000000-0000-4000-8000-000000000002", "b".repeat(64));

function setup(path = response) {
  let current = `${origin}${path}`;
  const navigation = createNavigation({
    readUrl: () => current,
    replaceUrl: (url) => {
      current = url;
    },
  });
  function move(path: string): void {
    current = `${origin}${path}`;
  }
  function visit(path: string): string | null {
    move(path);
    return navigation.change(current);
  }
  return { navigation, visit, move, url: () => current };
}

test("test_navigation_should_restore_the_private_url_when_leaving_the_form_is_cancelled", () => {
  const { navigation, visit, url } = setup();
  navigation.protect(() => false);
  assert.equal(visit(otherResponse), null);
  assert.equal(url(), `${origin}${response}`);
  assert.equal(navigation.url(), url());
});

test("test_navigation_should_follow_the_same_document_history_when_leaving_is_allowed", () => {
  const { navigation, visit, url } = setup();
  let allowed = false;
  navigation.protect(() => allowed);
  assert.equal(visit(otherResponse), null);
  allowed = true;
  assert.equal(visit(otherResponse), `${origin}${otherResponse}`);
  assert.equal(url(), navigation.url());
  assert.equal(visit(response), `${origin}${response}`);
});

test("test_navigation_should_release_a_guard_when_its_form_is_unmounted", () => {
  const { navigation, visit } = setup();
  const release = navigation.protect(() => false);
  release();
  assert.equal(visit(otherResponse), `${origin}${otherResponse}`);
});

test("test_navigation_should_pin_a_published_revision_and_keep_the_query_without_remounting", () => {
  const entry = publicStudyPath(id);
  const pinned = publicStudyPath(id, 2);
  const { navigation, url } = setup(`${entry}?utm_source=example`);
  assert.equal(navigation.replacePath(entry, pinned), true);
  assert.equal(url(), `${origin}${pinned}?utm_source=example`);
  assert.equal(navigation.change(url()), null);
});

test("test_navigation_should_ignore_stale_fragment_events_when_urls_change_quickly", () => {
  const { navigation, move, url } = setup();
  let prompts = 0;
  navigation.protect(() => {
    prompts += 1;
    return false;
  });
  move(otherResponse);
  move("/responses#unrecognized");
  assert.equal(navigation.change(`${origin}${otherResponse}`), null);
  assert.equal(prompts, 0);
  assert.equal(navigation.change(url()), null);
  assert.equal(prompts, 1);
  assert.equal(url(), `${origin}${response}`);
});

test("test_navigation_should_leave_a_new_page_alone_when_an_old_publication_load_finishes_late", () => {
  const entry = publicStudyPath(id);
  const pinned = publicStudyPath(id, 2);
  const { navigation, visit, url, move } = setup(entry);
  move(`${entry}#anchor`);
  assert.equal(navigation.replacePath(entry, pinned), false, "the fragment change is pending");
  assert.equal(visit("/admin"), `${origin}/admin`);
  assert.equal(navigation.replacePath(entry, pinned), false);
  assert.equal(url(), `${origin}/admin`);
});
