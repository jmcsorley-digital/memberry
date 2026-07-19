export const PERSONAL_TAGS = [
  "Personal Development",
  "Health & Fitness",
  "Spirituality",
  "Relationships",
  "Finance",
  "Mindset",
] as const;

export const PROFESSIONAL_TAGS = [
  "Business Development",
  "Marketing",
  "Sales",
  "Leadership",
  "Communication",
  "Product",
  "Engineering",
] as const;

export function slugify(label: string): string {
  return label
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}