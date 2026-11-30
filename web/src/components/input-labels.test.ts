import assert from "node:assert/strict";
import { test } from "node:test";
import { inputLabel } from "./input-labels.ts";

test("test_input_label_should_use_a_readable_fallback_when_the_translation_is_blank", () => {
  const context = {
    language: "fr",
    baseLanguage: "en",
    answers: new Map(),
    fields: new Map(),
  };
  const labels = [
    { language: "en", text: "Welcome" },
    { language: "fr", text: "" },
  ];
  assert.equal(inputLabel(labels, "Option 1", context), "Option 1");
  assert.equal(inputLabel([], "Option 2", context), "Option 2");
});
