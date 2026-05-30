/** Must match backend `DEFAULT_PARENT_GROUPS` order/names. */
export const DEFAULT_PARENT_GROUPS = [
  "Food",
  "Transport",
  "Bills",
  "Health",
  "Shopping",
  "Debt",
  "Transfer",
  "Other",
] as const;

export type ParentGroupName = (typeof DEFAULT_PARENT_GROUPS)[number] | string;

export const MAX_PARENT_GROUPS = 10;
export const MAX_CUSTOM_SUBCATEGORIES = 20;

/** Built-in subcategory slugs (form value) → default parent group. */
const BUILTIN_SUB_TO_GROUP: Record<string, string> = {
  food: "Food",
  transport: "Transport",
  entertainment: "Shopping",
  shopping: "Shopping",
  bills: "Bills",
  health: "Health",
  debt: "Debt",
};

export function defaultGroupForBuiltinSubValue(value: string): string {
  const k = String(value || "")
    .trim()
    .toLowerCase();
  return BUILTIN_SUB_TO_GROUP[k] ?? "Other";
}

export function inferGroupForExpense(
  expense: { category?: string | null; categoryGroup?: string | null; type?: string | null },
  defs: { category: string; categoryGroup: string | null }[],
): string | null {
  const raw = expense.categoryGroup;
  if (raw != null && String(raw).trim() !== "") return String(raw).trim();

  const cat = String(expense.category ?? "").trim();
  if (!cat) return null;

  const found = defs.find(
    (d) => d.category.toLowerCase() === cat.toLowerCase(),
  );
  if (found?.categoryGroup) return found.categoryGroup;

  const slug = cat.toLowerCase();
  if (BUILTIN_SUB_TO_GROUP[slug]) return BUILTIN_SUB_TO_GROUP[slug];

  return null;
}
