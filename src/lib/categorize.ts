export type Rule = { keyword: string; categoryId: string };
type Category = { id: string; name: string };
export function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}
const groups = [
  [
    "materials?",
    "cement|sand|gravel|bricks?|steel|timber|tiles?|concrete|aggregate|plywood|rebar",
  ],
  ["labou?r", "mason|wages?|salary|helpers?|labour|labor"],
  ["electrical", "wiring|switches|cables?|electrician|electrical"],
  ["plumbing", "pipes?|plumber|fittings?|plumbing"],
  ["paint(?:ing)?", "primer|paint|painting|putty"],
  ["transport(?:ation)?", "delivery|freight|truck|transport"],
  ["legal", "registration|notary|stamp duty|permit"],
  ["survey", "survey|architect|blueprint"],
];
export function suggestCategory(
  input: string,
  categories: Category[],
  rules: Rule[],
) {
  const words = " " + normalize(input) + " ";
  const matches = (keyword: string) =>
    words.includes(" " + normalize(keyword) + " ");
  const custom = rules
    .filter((r) => matches(r.keyword))
    .sort((a, b) => b.keyword.length - a.keyword.length)[0];
  if (custom) return custom.categoryId;
  const found = categories
    .filter((c) => matches(c.name))
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (found) return found.id;
  for (const [name, terms] of groups) {
    if (!new RegExp("\\b(?:" + terms + ")\\b").test(words)) continue;
    const category = categories.find((c) =>
      new RegExp("\\b" + name + "\\b", "i").test(c.name),
    );
    if (category) return category.id;
  }
  return "";
}
