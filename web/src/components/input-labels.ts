import { localized, pipeText, plainText } from "../survey/text.ts";
import type { Answers, ChoiceLabel } from "../survey/types.ts";

interface LabelContext {
  language: string;
  baseLanguage: string | null;
  answers: Answers;
  fields: ReadonlyMap<string, string>;
}

export function inputLabel(
  labels: readonly ChoiceLabel[],
  fallback: string,
  { language, baseLanguage, answers, fields }: LabelContext,
): string {
  const label = localized(labels, language, baseLanguage);
  return pipeText(plainText(label?.text), answers, fields).text || fallback;
}
