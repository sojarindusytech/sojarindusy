import { fetchCategoriesTree } from "@/actions/category";
import { Navbar } from "./Navbar";
import { getCurrentUserProfile } from "@/actions/auth";
import { isAdminRole } from "@/lib/auth-guard";
import { withEnquiryCategories } from "@/lib/enquiry-products";

export async function GlobalHeader() {
  const [{ treeNodes }, { user, profile }] = await Promise.all([
    fetchCategoriesTree(),
    getCurrentUserProfile(),
  ]);

  const isAdmin = isAdminRole(profile?.role);
  const isManufacturer = profile?.role === "manufacturer";
  const companyName = profile?.company_name || null;
  const userName = profile
    ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || null
    : null;

  return (
    <Navbar
      categories={withEnquiryCategories(treeNodes, (c) => ({ ...c, parent_id: null, is_active: true, depth: 0, children: [] }))}
      user={user}
      isAdmin={isAdmin}
      isManufacturer={isManufacturer}
      companyName={companyName}
      userName={userName}
    />
  );
}

