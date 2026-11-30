import { attribute } from "../survey/attributes.ts";
import type { RuntimeQuestion } from "../survey/engine.ts";
import { localized, pipeText, plainText } from "../survey/text.ts";
import { QuestionInput, type QuestionInputProps } from "./QuestionInput.tsx";
import { QuestionImages } from "./QuestionImages.tsx";

interface QuestionCardProps extends Omit<QuestionInputProps, "label"> {
  errors: string[];
  warnings: string[];
  readOnly: boolean;
  onClear: (fields: readonly string[]) => void;
  mediaBaseUrl: string | null;
  showDiagnostics: boolean;
}

function requirement(question: RuntimeQuestion): string {
  if (question.source.sourceType === "X") return "Information";
  if (question.source.sourceType === "*") return "Calculé";
  if (question.source.mandatory === "strict") return "Obligatoire";
  if (question.source.mandatory === "soft") return "Recommandé";
  return "Facultatif";
}

export function QuestionCard(props: QuestionCardProps) {
  const { question, language, baseLanguage, answers, fields, errors, warnings, readOnly, onClear } =
    props;
  const label = localized(question.source.labels, language, baseLanguage);
  const title = pipeText(plainText(label?.text), answers, fields);
  const help = pipeText(plainText(label?.help), answers, fields);
  const questionLabel = title.text || "Question";
  let meta = requirement(question);
  if (props.showDiagnostics) meta = `${question.source.code} · ${meta}`;
  const issues = [...question.issues, ...title.issues, ...help.issues];
  let issueContent = null;
  if (issues.length > 0) {
    issueContent = [
      <p className="warning" key="unavailable">
        Une partie de cette question est indisponible.
      </p>,
    ];
    if (props.showDiagnostics)
      issueContent = issues.map((issue, index) => (
        <p className="warning" key={`${index}-${issue}`}>
          {issue}
        </p>
      ));
  }
  const errorContent = errors.map((error) => (
    <p className="error" key={error}>
      {error}
    </p>
  ));
  const warningContent = warnings.map((warning) => (
    <p className="warning" key={warning}>
      {warning}
    </p>
  ));
  let helpContent = null;
  if (help.text !== "" && attribute(question.source, "hide_help") !== "1")
    helpContent = (
      <p className="question-help" id={`help-${question.source.id}`}>
        {help.text}
      </p>
    );
  function handleClear(): void {
    onClear(question.fields);
  }
  if (question.source.sourceType === "X") {
    return (
      <section className="question information">
        <p className="question-meta">{meta}</p>
        <p className="question-title">{title.text}</p>
        <QuestionImages
          question={question.source}
          baseUrl={props.mediaBaseUrl}
          language={language}
        />
        {helpContent}
        {issueContent}
      </section>
    );
  }
  let clearContent = null;
  let inputContent = null;
  if (question.issues.length === 0)
    inputContent = <QuestionInput {...props} label={questionLabel} />;
  if (question.issues.length === 0 && !readOnly && question.source.sourceType !== "*")
    clearContent = (
      <button type="button" className="text-button" onClick={handleClear}>
        Effacer la réponse
      </button>
    );
  return (
    <fieldset
      id={`question-${question.source.id}`}
      tabIndex={-1}
      className="question"
      disabled={readOnly || question.issues.length > 0}
      aria-describedby={`help-${question.source.id}`}
    >
      <legend>
        <span className="question-meta">{meta}</span>
        <span className="question-title">{questionLabel}</span>
      </legend>
      {helpContent}
      <QuestionImages question={question.source} baseUrl={props.mediaBaseUrl} language={language} />
      {issueContent}
      {inputContent}
      <div aria-live="polite">
        {errorContent}
        {warningContent}
      </div>
      {clearContent}
    </fieldset>
  );
}
