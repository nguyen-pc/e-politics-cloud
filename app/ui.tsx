import { Slot } from "@radix-ui/react-slot";
import { twMerge } from "tailwind-merge";
import type { ComponentProps } from "react";
export function Button({
  asChild,
  className,
  ...props
}: ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={twMerge("primary", className)} {...props} />;
}
export type Option = { id: string; text: string };
export type Question = {
  id: string;
  content: string;
  options: Option[];
  category_id: string;
  category_name?: string;
  practice_eligible: boolean;
  correct_option_id: string;
  explanation: string;
  selected_option_id: string | null;
  flagged: boolean;
};
export type Category = {
  id: string;
  name: string;
  description: string;
  available: number;
};
export type Exam = {
  revision: number;
  description?: string;
  exit_limit: number | null;
  auto_submit: boolean;
  id: string;
  title: string;
  join_code: string;
  duration_minutes: number;
  question_count: number;
  passing_score: number;
  mode: string;
  pool: string[];
  start_at: string;
  end_at: string;
  status: string;
  release_results: boolean;
};
export type Person = {
  id: string;
  display_name: string;
  email?: string;
  student_code?: string;
  role: string;
  status: string;
};
export type Result = Exam &
  Person & {
    exam_id: string;
    paper_number?: number | null;
    can_review?: boolean;
    exit_count: number;
    started_at: string;
    submitted_at: string;
    score: number | null;
    correct_count: number;
  };
export type State = {
  user: Person;
  demo: boolean;
  setup: boolean;
  expired: boolean;
  history: Result[];
  summary?: {
    completed: number;
    graded: number;
    average: number | null;
    highest: number | null;
    passed: number;
    bands: number[];
    users: number;
    questions: number;
    exams: number;
  };
  categories: Category[];
  questions: Question[];
  users: Person[];
  exams: Exam[];
};
export async function api(path: string, body?: unknown) {
  const res = await fetch("/api/" + path, {
    method:
      body === undefined ? "GET" : path.endsWith("/answers") ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json();
  if (res.status === 401 && path !== "login") {
    location.replace("/login?expired=1");
  }
  if (!res.ok) throw Error(data.error);
  return data;
}
export const date = (d: string) =>
  new Date(d).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
export const score = (v: number) =>
  v.toLocaleString("vi-VN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
export function fields(f: HTMLFormElement) {
  return Object.fromEntries(new FormData(f)) as Record<string, string>;
}
