import { useId, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import {
  choiceLabel,
  removeChoice,
  duplicateChoices,
  duplicateMessage,
} from "@/lib/choices";
import type { Question } from "./ui";
import "./answer-fields.css";

type Choices = { answers: string[]; key: string };

export function AnswerFields({
  group,
  value,
  change,
  required = false,
}: {
  group: string;
  value: Choices;
  change: (next: Choices) => void;
  required?: boolean;
}) {
  const { answers, key } = value;
  const errorId = useId();
  const groups = duplicateChoices(answers);
  const duplicates = new Set(groups.flat());
  const root = useRef<HTMLFieldSetElement>(null);
  function focus(index: number) {
    requestAnimationFrame(() =>
      root.current
        ?.querySelectorAll<HTMLInputElement>('input[type="text"]')
        [index]?.focus(),
    );
  }
  return (
    <fieldset className="answer-fields" ref={root}>
      <legend>Lựa chọn trả lời</legend>
      <small>Chọn ô tròn để đánh dấu một đáp án đúng.</small>
      {answers.map((answer, i) => {
        const letter = choiceLabel(i);
        return (
          <div
            className={"answer-row" + (key === letter ? " correct-answer" : "")}
            key={i}
          >
            <label>
              <input
                type="radio"
                name={group}
                value={letter}
                required={required}
                aria-label={"Đáp án đúng " + letter}
                checked={key === letter}
                onChange={() => change({ answers, key: letter })}
              />
              {letter}
            </label>
            <input
              type="text"
              name="answers"
              aria-invalid={duplicates.has(i)}
              aria-describedby={duplicates.has(i) ? errorId : undefined}
              maxLength={2000}
              required={required}
              aria-label={"Lựa chọn " + letter}
              placeholder={"Lựa chọn " + letter}
              value={answer}
              onChange={(e) =>
                change({
                  answers: answers.map((a, j) =>
                    i === j ? e.target.value : a,
                  ),
                  key,
                })
              }
            />
            {key === letter && <Check size={18} aria-hidden="true" />}
            <button
              type="button"
              disabled={answers.length <= 2}
              title={
                answers.length <= 2
                  ? "Cần ít nhất 2 lựa chọn"
                  : "Xóa lựa chọn " + letter
              }
              aria-label={"Xóa lựa chọn " + letter}
              onClick={() => {
                change(removeChoice(answers, key, i));
                focus(Math.min(i, answers.length - 2));
              }}
            >
              <X />
            </button>
          </div>
        );
      })}
      {groups.length > 0 && (
        <div id={errorId} role="alert">
          {groups.map((group) => (
            <p key={group[0]}>{duplicateMessage(group)}</p>
          ))}
        </div>
      )}
      <div className="row">
        <button
          type="button"
          onClick={() => {
            change({ answers: [...answers, ""], key });
            focus(answers.length);
          }}
        >
          <Plus />
          Thêm lựa chọn
        </button>
        <small aria-live="polite">
          {key ? "Đáp án đúng " + key : "Chưa chọn đáp án"}
        </small>
      </div>
    </fieldset>
  );
}

export function BankAnswers({ question }: { question?: Question }) {
  const [value, set] = useState({
    answers: question?.options.map((o) => o.text) ?? ["", "", "", ""],
    key: question?.correct_option_id ?? "",
  });
  return <AnswerFields group="key" value={value} change={set} required />;
}
