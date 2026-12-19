import TaxonomyManager from "@/components/admin/TaxonomyManager";

export default function AdminCategoriesPage() {
  return (
    <TaxonomyManager
      copy={{
        path: "categories",
        title: "Categories",
        description: "The activity types users pick when they create a plan and filter in Discover.",
        singular: "category",
        usageUnit: "plan",
        emptyHint: "Add the first category so users can create plans.",
      }}
    />
  );
}
