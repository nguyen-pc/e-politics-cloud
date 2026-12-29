export function choiceLabel(index: number) {
  let label = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    label = String.fromCharCode(65 + ((n - 1) % 26)) + label;
  }
  return label;
}

export function choiceIndex(label: string) {
  if (!/^[A-Z]+$/.test(label)) return -1;
  let n = 0;
  for (const c of label) n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
}

export function removeChoice(answers: string[], key: string, index: number) {
  const selected = choiceIndex(key);
  return {
    answers: answers.filter((_, i) => i !== index),
    key:
      selected === index
        ? ""
        : selected > index
          ? choiceLabel(selected - 1)
          : key,
  };
}

export const normalize = (s: string) =>
  s.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi").normalize("NFC");
export function duplicateChoices(answers: string[]) {
  const groups = new Map<string, number[]>();
  answers.forEach((answer, i) => {
    const value = normalize(answer);
    if (!value) return;
    const group = groups.get(value);
    if (group) group.push(i);
    else groups.set(value, [i]);
  });
  return [...groups.values()].filter((group) => group.length > 1);
}

export function duplicateMessage(group: number[]) {
  const labels = group.map(choiceLabel);
  const last = labels.pop();
  return (
    "Lựa chọn " +
    labels.join(", ") +
    " và " +
    last +
    " trùng nhau. Hãy nhập nội dung khác nhau cho từng lựa chọn."
  );
}
