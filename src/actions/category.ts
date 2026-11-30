"use server";
import { compareCategories } from "@/lib/category-order";
import { recordAudit } from "@/lib/server/audit";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth-guard";
import { Category, CategoryNode } from "@/types/database.types";
import { revalidatePath, unstable_cache, updateTag } from "next/cache";

// Helper to convert category name into URL-safe slug
export async function generateSlug(name: string): Promise<string> {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function fetchCategoryBySlug(slug: string): Promise<Category | null> {
  try {
    // From the shared category list (no extra query per category page).
    const { data } = await loadCategoryRows();
    const found = data?.find((c) => c.slug === slug);
    if (!found) {
      const fallback = SEED_CATEGORIES.find((c) => c.slug === slug);
      return fallback || null;
    }
    return found;
  } catch {
    const fallback = SEED_CATEGORIES.find((c) => c.slug === slug);
    return fallback || null;
  }
}

// Initial Seed Categories for Tooling Domain fallback
const SEED_CATEGORIES: Category[] = [
  {
    id: "cat-end-mills",
    name: "End Mills",
    slug: "end-mills",
    parent_id: null,
    description: "Solid carbide and HSS end milling cutters",
    image_url: "/assets/category/end mills.png",
    display_order: 1,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "cat-flat-end-mills",
    name: "Flat End Mills",
    slug: "flat-end-mills",
    parent_id: "cat-end-mills",
    description: "Square end mills for slotting, profiling, and shoulder milling",
    image_url: null,
    display_order: 1,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "cat-4flute-standard",
    name: "4-Flute Standard HRC55",
    slug: "4-flute-standard-hrc55",
    parent_id: "cat-flat-end-mills",
    description: "4-flute high hardness end mills for steel up to HRC 55",
    image_url: null,
    display_order: 1,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "cat-ball-nose",
    name: "Ball Nose End Mills",
    slug: "ball-nose-end-mills",
    parent_id: "cat-end-mills",
    description: "Spherical end mills for 3D contouring and die mold machining",
    image_url: null,
    display_order: 2,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "cat-drills",
    name: "Drills",
    slug: "drills",
    parent_id: null,
    description: "High performance internal coolant and solid carbide drills",
    image_url: "/assets/category/drills.png",
    display_order: 2,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "cat-oscillating-blades",
    name: "Oscillating Blades",
    slug: "oscillating-blades",
    parent_id: null,
    description: "Industrial oscillating blades and cutting attachments",
    image_url: "/assets/category/oscillating blades.png",
    display_order: 3,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "cat-carbide-parts",
    name: "Carbide Parts",
    slug: "carbide-parts",
    parent_id: null,
    description: "Precision engineered carbide wear parts and specialized components",
    image_url: "/assets/category/carbide parts.png",
    display_order: 4,
    is_active: true,
    created_at: new Date().toISOString(),
  },
];

/**
 * Category rows, shared across requests: the header on every page needs them, so they are
 * read from the database at most every 5 minutes, and at once after any category change
 * (updateTag(CATEGORIES_TAG) in the actions below). Uses the service client, no cookies,
 * so the cached copy is the same for every visitor.
 */
const CATEGORIES_TAG = "categories";
const loadCategoryRows = unstable_cache(
  async () => {
    const { data, error } = await createAdminClient()
      .from("categories")
      .select("*")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true });
    // Thrown, so a database hiccup is never cached; the caller falls back for this request only.
    if (error) throw new Error(error.message);
    return { data: (data as Category[] | null) ?? null, error: null };
  },
  ["categories-all"],
  { tags: [CATEGORIES_TAG], revalidate: 300 }
);

/**
 * Fetch all categories from Supabase and build a recursive parent-child tree
 */
export async function fetchCategoriesTree(): Promise<{
  flatCategories: Category[];
  treeNodes: CategoryNode[];
}> {
  let categoriesList: Category[] = [];

  try {
    const { data } = await loadCategoryRows();

    if (!data || data.length === 0) {
      console.warn("Categories table empty; showing the starter categories.");
      categoriesList = SEED_CATEGORIES;
    } else {
      categoriesList = data as Category[];
    }
  } catch (err) {
    console.warn("Exception loading categories from database:", err);
    categoriesList = SEED_CATEGORIES;
  }

  // Create a map for quick parent lookup
  const categoryMap = new Map<string, CategoryNode>();
  categoriesList.forEach((cat) => {
    categoryMap.set(cat.id, {
      ...cat,
      depth: 0,
      children: [],
      parent_name: null,
    });
  });

  // Assign parent names and depth
  categoryMap.forEach((node) => {
    if (node.parent_id && categoryMap.has(node.parent_id)) {
      const parent = categoryMap.get(node.parent_id);
      node.parent_name = parent?.name || null;
    }
  });

  // Build tree structure
  const rootNodes: CategoryNode[] = [];

  const buildSubtree = (parentId: string | null, depth: number): CategoryNode[] => {
    const children: CategoryNode[] = [];
    categoryMap.forEach((node) => {
      if (node.parent_id === parentId) {
        node.depth = depth;
        node.children = buildSubtree(node.id, depth + 1);
        children.push(node);
      }
    });
    return children.sort(compareCategories);
  };

  categoryMap.forEach((node) => {
    if (!node.parent_id || !categoryMap.has(node.parent_id)) {
      node.depth = 0;
      node.children = buildSubtree(node.id, 1);
      rootNodes.push(node);
    }
  });

  return {
    flatCategories: [...categoriesList].sort(compareCategories),
    treeNodes: rootNodes.sort(compareCategories),
  };
}

/**
 * Upload an image to Supabase Storage bucket 'category-images'
 */
export async function uploadCategoryImage(formData: FormData): Promise<{
  publicUrl?: string;
  error?: string;
}> {
  await requireAdmin();
  const supabase = createAdminClient();
  const file = formData.get("file") as File;

  if (!file || file.size === 0) {
    return { error: "No image file provided." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { error: "Image must be 10 MB or smaller." };
  }

  const fileExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const fileName = `category_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
  const filePath = `categories/${fileName}`;

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { data, error } = await supabase.storage
      .from("category-images")
      .upload(filePath, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: true,
      });

    if (error) {
      // If bucket is not initialized yet in Supabase, explain clearly
      if (error.message.includes("Bucket not found")) {
        return {
          error: "Storage bucket 'category-images' does not exist yet. Please run the SQL migration in your database manager.",
        };
      }
      return { error: error.message };
    }

    const { data: publicUrlData } = supabase.storage
      .from("category-images")
      .getPublicUrl(filePath);

    return { publicUrl: publicUrlData.publicUrl };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to upload image file." };
  }
}

/**
 * Create a new category
 */
export async function createCategory(formData: FormData): Promise<{
  success?: boolean;
  error?: string;
  category?: Category;
}> {
  await requireAdmin();
  const supabase = createAdminClient();

  const name = (formData.get("name") as string)?.trim();
  let slug = (formData.get("slug") as string)?.trim();
  const parentIdRaw = (formData.get("parent_id") as string)?.trim();
  const parent_id = parentIdRaw && parentIdRaw !== "none" && parentIdRaw !== "null" ? parentIdRaw : null;
  const description = (formData.get("description") as string)?.trim() || null;
  const image_url = (formData.get("image_url") as string)?.trim() || null;
  const display_order = Number(formData.get("display_order")) || 0;
  const is_active = formData.get("is_active") === "true" || formData.get("is_active") === "on" || formData.get("is_active") === "1";

  if (!name) {
    return { error: "Category name is required." };
  }

  if (!slug) {
    slug = await generateSlug(name);
  } else {
    slug = await generateSlug(slug);
  }

  const newCategory: Partial<Category> = {
    name,
    slug,
    parent_id,
    description,
    image_url,
    display_order,
    is_active,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from("categories")
      .insert(newCategory as never)
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return { error: `Category with slug "${slug}" already exists. Please use a unique name or slug.` };
      }
      return { error: error.message };
    }

    await recordAudit({ action: "category.create", entity: "category", entityId: (data as Category).id, summary: `Created category ${(data as Category).name}` });
    revalidatePath("/admin/categories");
    updateTag(CATEGORIES_TAG);
    return { success: true, category: data as Category };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create category." };
  }
}

/**
 * Update an existing category
 */
export async function updateCategory(
  id: string,
  formData: FormData
): Promise<{
  success?: boolean;
  error?: string;
}> {
  await requireAdmin();
  const supabase = createAdminClient();

  const name = (formData.get("name") as string)?.trim();
  let slug = (formData.get("slug") as string)?.trim();
  const parentIdRaw = (formData.get("parent_id") as string)?.trim();
  const parent_id = parentIdRaw && parentIdRaw !== "none" && parentIdRaw !== "null" ? parentIdRaw : null;
  const description = (formData.get("description") as string)?.trim() || null;
  const image_url = (formData.get("image_url") as string)?.trim() || null;
  const display_order = Number(formData.get("display_order")) || 0;
  const is_active = formData.get("is_active") === "true" || formData.get("is_active") === "on" || formData.get("is_active") === "1";

  if (!name) {
    return { error: "Category name is required." };
  }

  if (parent_id === id) {
    return { error: "A category cannot be its own parent." };
  }

  if (!slug) {
    slug = await generateSlug(name);
  } else {
    slug = await generateSlug(slug);
  }

  try {
    const { error } = await supabase
      .from("categories")
      .update({
        name,
        slug,
        parent_id,
        description,
        image_url,
        display_order,
        is_active,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("id", id);

    if (error) {
      return { error: error.message };
    }

    await recordAudit({ action: "category.update", entity: "category", entityId: id, summary: "Edited category" });
    revalidatePath("/admin/categories");
    updateTag(CATEGORIES_TAG);
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update category." };
  }
}

/**
 * Delete a category (Strict rule: Prevent deletion if child categories or products exist)
 */
export async function deleteCategory(id: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  await requireAdmin();
  const supabase = createAdminClient();

  try {
    // 1. Fetch category name
    const { data: catData } = await supabase
      .from("categories")
      .select("name")
      .eq("id", id)
      .maybeSingle();

    const typedCat = catData as { name?: string } | null;
    const catName = typedCat?.name ? `"${typedCat.name}"` : "this category";

    // 2. Check if child categories exist
    const { data: children, error: checkErr } = await supabase
      .from("categories")
      .select("id, name")
      .eq("parent_id", id);

    const childList = (children || []) as Array<{ id: string; name: string }>;
    if (childList.length > 0) {
      return {
        error: `Cannot delete ${catName} because it contains ${childList.length} subcategory(${childList.map((c) => c.name).join(", ")}). Please re-assign or delete child categories first.`,
      };
    }

    // 3. Check if any products are associated with this category
    const { data: productLinks, error: prodErr } = await supabase
      .from("product_categories")
      .select("product_id, products(id, title)")
      .eq("category_id", id);

    if (productLinks && productLinks.length > 0) {
      const productTitles = productLinks
        .map((p: any) => p.products?.title)
        .filter((t: string | undefined): t is string => Boolean(t && t.trim()));

      const count = productLinks.length;
      const productListStr = productTitles.length > 0
        ? ` (${productTitles.slice(0, 3).map(t => `"${t}"`).join(", ")}${productTitles.length > 3 ? ` and ${productTitles.length - 3} more` : ""})`
        : "";

      return {
        error: `Cannot delete category ${catName} because it is currently assigned to ${count} product family${count > 1 ? "ies" : ""}${productListStr}. Please remove or reassign the product(s) before deleting this category.`,
      };
    }

    // 4. Perform deletion
    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id);

    if (error) {
      if (error.code === "23503") {
        return {
          error: `Cannot delete category ${catName} because it is referenced by existing products.`,
        };
      }
      return { error: error.message || "Failed to delete category." };
    }

    await recordAudit({ action: "category.delete", entity: "category", entityId: id, summary: "Deleted category" });
    revalidatePath("/admin/categories");
    updateTag(CATEGORIES_TAG);
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete category." };
  }
}

/**
 * Toggle category active status
 */
export async function toggleCategoryStatus(
  id: string,
  is_active: boolean
): Promise<{ success?: boolean; error?: string }> {
  await requireAdmin();
  const supabase = createAdminClient();

  try {
    const { error } = await supabase
      .from("categories")
      .update({ is_active, updated_at: new Date().toISOString() } as never)
      .eq("id", id);

    if (error) return { error: error.message };

    await recordAudit({ action: is_active ? "category.activate" : "category.deactivate", entity: "category", entityId: id, summary: `Category ${is_active ? "shown" : "hidden"}` });
    revalidatePath("/admin/categories");
    updateTag(CATEGORIES_TAG);
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to toggle status." };
  }
}
