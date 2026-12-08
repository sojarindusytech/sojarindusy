"use client";
import { useUrlState } from "@/lib/use-url-state";
import { compareProductSeries } from "@/lib/series-order";

import { Highlight } from "@/components/common/Highlight";
import { PageTitle } from "@/components/common/PageTitle";
import { specLabel } from "@/lib/tool-size";
import React, { useState, useTransition } from "react";
import { Product, ProductVariant, CategoryNode, Attribute, Tag } from "@/types/database.types";
import { deleteProduct, fetchProductsList, restoreArchivedProduct } from "@/actions/product";
import { deleteSku } from "@/actions/product-management";
import { ProductUploadModal } from "@/components/admin/ProductUploadModal";
import { ProductEditModal } from "@/components/admin/ProductEditModal";
import { AddSkuModal } from "@/components/admin/AddSkuModal";
import { EditSkuModal } from "@/components/admin/EditSkuModal";
import { AppendSkuModal } from "@/components/admin/AppendSkuModal";
import { BulkUpdateModal } from "@/components/admin/BulkUpdateModal";
import { SkuStockLogModal } from "@/components/admin/SkuStockLogModal";
import toast from "react-hot-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconAction } from "@/components/common/IconAction";
import { ConfirmActionDialog } from "@/components/common/ConfirmActionDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Package,
  Boxes,
  Tags,
  Plus,
  Search,
  Upload,
  ChevronDown,
  ChevronUp,
  Tag as TagIcon,
  CheckCircle2,
  Trash2,
  Edit2,
  ExternalLink,
  ShoppingCart,
  Minus,
  Download,
  Eye,
  FileSpreadsheet,
  Layers,
  Sparkles,
  History,
  RotateCcw,
  ArrowUpDown,
  FolderTree,
  Archive,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

interface ProductManagementClientProps {
  initialProducts: Product[];
  treeNodes?: CategoryNode[];
  availableAttributes?: Attribute[];
  availableTags?: Tag[];
}

/** The first few SKU codes in a product that match the search. */
function MatchedSkus({ variants, query }: { variants: ProductVariant[] | undefined; query: string }) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const hits = (variants ?? []).filter((v) => !v.is_archived && v.sku.toLowerCase().includes(q));
  if (hits.length === 0) return null;
  return (
    <div className="mt-0.5 font-mono text-[12px] font-medium text-slate-500">
      {hits.slice(0, 3).map((v, i) => (
        <span key={v.id}>{i > 0 && ", "}<Highlight text={v.sku} query={query} /></span>
      ))}
      {hits.length > 3 && ` +${hits.length - 3} more`}
    </div>
  );
}

export function ProductManagementClient({
  initialProducts,
  treeNodes = [],
  availableAttributes,
  availableTags,
}: ProductManagementClientProps) {
  const activeAttributes = availableAttributes || availableTags || [];
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useUrlState("q");
  const [familyAttr, setFamilyAttr] = useState("all");
  const [familyStock, setFamilyStock] = useState<"all" | "in_stock" | "out_of_stock" | "no_skus">("all");
  const [familyStatus, setFamilyStatus] = useState<"all" | "active" | "archived">("all");
  const [familySort, setFamilySort] = useState<"series" | "newest" | "title" | "skus">("series");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("upload") === "true" || searchParams.get("modal") === "open") {
      setIsUploadModalOpen(true);
    }
  }, [searchParams]);

  const [expandedProductIds, setExpandedProductIds] = useState<Record<string, boolean>>({});
  const [selectedSkus, setSelectedSkus] = useState<Record<string, string[]>>({});
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingSku, setEditingSku] = useState<{ variant: ProductVariant, attributes: { id: string; name: string }[] } | null>(null);
  const [addingSkuProductId, setAddingSkuProductId] = useState<{ id: string, attributes: { id: string; name: string }[] } | null>(null);
  const [appendingSkuProductId, setAppendingSkuProductId] = useState<{ id: string, attributes: Attribute[] } | null>(null);
  const [bulkUpdatingProductId, setBulkUpdatingProductId] = useState<string | null>(null);
  const [viewingStockLogVariant, setViewingStockLogVariant] = useState<{ variant: ProductVariant, productTitle: string } | null>(null);
  const [attributeFilters, setAttributeFilters] = useState<Record<string, string>>({});
  const [skuSearchQueries, setSkuSearchQueries] = useState<Record<string, string>>({});
  const [skuStockFilters, setSkuStockFilters] = useState<Record<string, "all" | "in_stock" | "out_of_stock">>({});
  const [selectedPath, setSelectedPath] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  // Delete confirmation (product or SKU) and the row whose restore is running.
  const [confirmDelete, setConfirmDelete] = useState<{ kind: "product" | "sku"; id: string; name: string } | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedProductIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  /** Runs inside the confirm dialog: it stays open with a spinner until this finishes. */
  const runDeleteProduct = async (id: string) => {
    const res = await deleteProduct(id);
    if (res.error) return { error: res.error };
    if (res.archived) {
      toast.success("Product archived. Order and invoice history is preserved.");
      await refreshProducts();
    } else {
      toast.success("Product deleted.");
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleRestore = (id: string) => {
    setRestoringId(id);
    startTransition(async () => {
      try {
        const res = await restoreArchivedProduct(id);
        if (res.error) {
          toast.error(res.error);
          return;
        }
        toast.success("Product restored.");
        await refreshProducts();
      } finally {
        setRestoringId(null);
      }
    });
  };

  const refreshProducts = async () => {
    const updated = await fetchProductsList();
    setProducts(updated);
  };

  const handleSelectAllSkus = (productId: string, variants: ProductVariant[], checked: boolean) => {
    setSelectedSkus(prev => ({
      ...prev,
      [productId]: checked ? variants.map(v => v.id) : []
    }));
  };

  const handleSelectSku = (productId: string, variantId: string, checked: boolean) => {
    setSelectedSkus(prev => {
      const current = prev[productId] || [];
      return {
        ...prev,
        [productId]: checked ? [...current, variantId] : current.filter(id => id !== variantId)
      };
    });
  };

  const runDeleteSku = async (variantId: string) => {
    const result = await deleteSku(variantId);
    if (result.error) return { error: result.error };
    toast.success(result.archived ? "SKU archived (history and logs preserved)." : "SKU deleted.");
    await refreshProducts();
  };

  const activeCategoryId = selectedPath.length > 0 ? selectedPath[selectedPath.length - 1] : "all";

  // Helper to collect all descendent category IDs including the root
  const getDescendantIds = (nodes: CategoryNode[], targetId: string): Set<string> => {
    const ids = new Set<string>();
    let targetNode: CategoryNode | null = null;
    
    const findNode = (n: CategoryNode[]) => {
      for (const node of n) {
        if (node.id === targetId) targetNode = node;
        if (node.children) findNode(node.children);
      }
    };
    findNode(nodes);

    if (targetNode) {
      ids.add((targetNode as CategoryNode).id);
      const addChildren = (n: CategoryNode) => {
        if (n.children) {
          for (const c of n.children) {
            ids.add(c.id);
            addChildren(c);
          }
        }
      };
      addChildren(targetNode);
    }
    return ids;
  };

  const activeCategoryAndDescendants = React.useMemo(() => {
    if (activeCategoryId === "all") return new Set<string>();
    return getDescendantIds(treeNodes, activeCategoryId);
  }, [activeCategoryId, treeNodes]);

  // Attribute names used by any product, for the attribute filter.
  const attributeNames = React.useMemo(
    () =>
      [...new Set(products.flatMap((p) => (p.attributes || p.tags || []).map((a) => a.name)))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [products]
  );
  const liveSkus = (p: Product) => p.variants?.filter((v) => !v.is_archived) ?? [];
  const sellable = (v: ProductVariant) => (v.stock_quantity || 0) - (v.reserved_quantity || 0) > 0;

  const filteredProducts = products.filter((p) => {
    const query = searchQuery.toLowerCase().trim();

    if (activeCategoryId !== "all" && !p.categories?.some(c => activeCategoryAndDescendants.has(c.id))) return false;
    if (familyStatus === "active" && p.archived_at) return false;
    if (familyStatus === "archived" && !p.archived_at) return false;
    if (familyAttr !== "all" && !(p.attributes || p.tags || []).some((a) => a.name === familyAttr)) return false;

    const skus = liveSkus(p);
    if (familyStock === "no_skus" && skus.length > 0) return false;
    if (familyStock === "in_stock" && !skus.some(sellable)) return false;
    if (familyStock === "out_of_stock" && !skus.some((v) => !sellable(v))) return false;

    if (!query) return true;
    return (
      p.title.toLowerCase().includes(query) ||
      !!p.slug?.toLowerCase().includes(query) ||
      !!p.short_description?.toLowerCase().includes(query) ||
      !!p.variants?.some((v) => v.sku.toLowerCase().includes(query) || !!v.hsn_code?.toLowerCase().includes(query))
    );
  }).sort((a, b) => {
    if (familySort === "newest") return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    if (familySort === "title") return a.title.localeCompare(b.title);
    if (familySort === "skus") return liveSkus(b).length - liveSkus(a).length;
    return compareProductSeries(a, b); // same brochure order as the shop
  });

  const filtering =
    !!searchQuery.trim() || selectedPath.length > 0 || familyAttr !== "all" || familyStock !== "all" || familyStatus !== "all";
  const clearFilters = () => {
    setSearchQuery("");
    setSelectedPath([]);
    setFamilyAttr("all");
    setFamilyStock("all");
    setFamilyStatus("all");
  };

  // KPI cards follow the search and category filters.
  const totalFamilies = filteredProducts.filter((p) => !p.archived_at).length;
  const totalSkus = filteredProducts.reduce((acc, p) => acc + (p.variants?.filter(v => !v.is_archived).length || 0), 0);
  const totalStock = filteredProducts.reduce(
    (acc, p) => acc + (p.variants?.filter(v => !v.is_archived).reduce((vAcc, v) => vAcc + (v.stock_quantity || 0), 0) || 0),
    0
  );

  // Generate cascading dropdown data
  const dropdownsToRender: { level: number; options: CategoryNode[]; selectedValue: string }[] = [];
  let currentOptions = treeNodes;
  let currentPathLevel = 0;
  
  while (currentOptions && currentOptions.length > 0) {
    const selectedValue = selectedPath[currentPathLevel] || "all";
    dropdownsToRender.push({ level: currentPathLevel, options: currentOptions, selectedValue });
    
    if (selectedValue === "all") {
      break;
    }
    
    const selectedNode = currentOptions.find(n => n.id === selectedValue);
    if (selectedNode && selectedNode.children && selectedNode.children.length > 0) {
      currentOptions = selectedNode.children;
      currentPathLevel++;
    } else {
      break;
    }
  }

  const handleCategorySelect = (level: number, value: string) => {
    const newPath = [...selectedPath].slice(0, level);
    if (value !== "all") {
      newPath.push(value);
    }
    setSelectedPath(newPath);
  };

  return (
    <div className="space-y-6 w-full max-w-full">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <PageTitle icon={Package}>Products</PageTitle>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Button
            size="sm"
            onClick={() => setIsUploadModalOpen(true)}
            className="w-full sm:w-auto justify-center h-9 px-4 text-xs bg-[#024AE5] text-white hover:bg-[#023ecc] gap-2 font-bold cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Add New Product</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="border border-slate-200 bg-white shadow-none rounded-xl p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Product Families</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{totalFamilies}</h3>
        </Card>
        <Card className="border border-slate-200 bg-white shadow-none rounded-xl p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Active SKUs</p>
          <h3 className="text-2xl font-bold text-[#024AE5] mt-1">{totalSkus}</h3>
        </Card>
        <Card className="border border-slate-200 bg-white shadow-none rounded-xl p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Total Stock Units</p>
          <h3 className="text-2xl font-bold text-[#3C8B4F] mt-1">{totalStock} Units</h3>
        </Card>
      </div>

      {/* Search & Filter Bar: one row on desktop (search takes what is left), stacked on small screens */}
      <div className="bg-white p-3 border border-slate-200 rounded-xl">
       <div className="flex flex-col xl:flex-row xl:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            aria-label="Search products"
            placeholder="Search product, slug, SKU code (e.g. SIH65) or HSN…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs bg-slate-50/60 border-slate-200"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center xl:flex-nowrap">
          {dropdownsToRender.map((dropdown) => (
            <Select key={dropdown.level} value={dropdown.selectedValue} onValueChange={(val) => handleCategorySelect(dropdown.level, val)}>
              <SelectTrigger className="h-9 text-xs bg-slate-50/60 border-slate-200 sm:w-40 gap-2" aria-label={dropdown.level === 0 ? "Category" : "Subcategory"}>
                <FolderTree className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="flex-1 text-left"><SelectValue placeholder="All Categories" /></span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{dropdown.level === 0 ? "All Categories" : "All Subcategories"}</SelectItem>
                {dropdown.options.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}

          {attributeNames.length > 0 && (
            <Select value={familyAttr} onValueChange={setFamilyAttr}>
              <SelectTrigger className="h-9 text-xs bg-slate-50/60 border-slate-200 sm:w-36 gap-2" aria-label="Attribute">
                <Tags className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="flex-1 text-left"><SelectValue /></span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Attributes</SelectItem>
                {attributeNames.map((n) => (
                  <SelectItem key={n} value={n}>{n}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={familyStock} onValueChange={(v) => setFamilyStock(v as typeof familyStock)}>
            <SelectTrigger className="h-9 text-xs bg-slate-50/60 border-slate-200 sm:w-36 gap-2" aria-label="Stock">
              <Boxes className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="flex-1 text-left"><SelectValue /></span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="in_stock">Has stock</SelectItem>
              <SelectItem value="out_of_stock">Has out-of-stock SKUs</SelectItem>
              <SelectItem value="no_skus">No SKUs</SelectItem>
            </SelectContent>
          </Select>

          <Select value={familyStatus} onValueChange={(v) => setFamilyStatus(v as typeof familyStatus)}>
            <SelectTrigger className="h-9 text-xs bg-slate-50/60 border-slate-200 sm:w-32 gap-2" aria-label="Status">
              <Archive className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="flex-1 text-left"><SelectValue /></span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>

          <Select value={familySort} onValueChange={(v) => setFamilySort(v as typeof familySort)}>
            <SelectTrigger className="h-9 text-xs bg-slate-50/60 border-slate-200 sm:w-40 gap-2" aria-label="Sort">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="flex-1 text-left"><SelectValue /></span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="series">Brochure order</SelectItem>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="title">Name (A–Z)</SelectItem>
              <SelectItem value="skus">Most SKUs</SelectItem>
            </SelectContent>
          </Select>

          {filtering && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 text-xs text-slate-500 hover:text-slate-800 gap-1 px-2.5">
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          )}
        </div>
       </div>
      </div>
      {/* Products & SKU Matrix Cards */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm mt-6">
        <div className="overflow-x-auto [scrollbar-width:thin]">
          <Table className="min-w-[850px] w-full text-xs">
          <TableHeader className="bg-slate-50 border-b border-slate-200">
            <TableRow className="hover:bg-slate-50">
              <TableHead className="w-10 text-center"></TableHead>
              <TableHead className="font-bold text-slate-900 h-10">Product Family</TableHead>
              <TableHead className="font-bold text-slate-900 h-10">Slug</TableHead>
              <TableHead className="font-bold text-slate-900 h-10 text-center">SKUs</TableHead>
              <TableHead className="font-bold text-slate-900 h-10 text-center">Attributes</TableHead>
              <TableHead className="font-bold text-slate-900 h-10 text-right pr-4">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-slate-500 font-medium">
                  No products found. Upload your first product family to get started!
                </TableCell>
              </TableRow>
            ) : (
              filteredProducts.map((product) => {
                const isExpanded = expandedProductIds[product.id] ?? false;
                const archived = !!product.archived_at;

                return (
                  <React.Fragment key={product.id}>
                    {/* Main Row */}
                    <TableRow className={cn("hover:bg-slate-50/70 border-b-slate-100 cursor-pointer transition-colors", isExpanded && "bg-slate-50/50")} onClick={() => toggleExpand(product.id)}>
                      <TableCell className="text-center py-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-slate-500 hover:text-slate-800"
                        >
                          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                      </TableCell>
                      <TableCell className="font-bold text-slate-900 py-3">
                        {product.series_no !== null && product.series_no !== undefined && (
                          <span
                            className="mr-2 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 border border-slate-200"
                            title="Brochure series number: the shop lists products in this order"
                          >
                            #{product.series_no}
                          </span>
                        )}
                        {archived ? (
                          <span className="text-slate-400"><Highlight text={product.title} query={searchQuery} /></span>
                        ) : (
                          <a
                            href={`/products/${product.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="Open the product page"
                            className="hover:text-[#024AE5] hover:underline underline-offset-2"
                          >
                            <Highlight text={product.title} query={searchQuery} />
                          </a>
                        )}
                        {archived && (
                          <Badge variant="outline" className="ml-2 text-[11px] text-amber-700 bg-amber-50 border-amber-200 font-semibold shadow-none">
                            Archived
                          </Badge>
                        )}
                        {/* Why this row matched, visible before expanding it. */}
                        {!isExpanded && <MatchedSkus variants={product.variants} query={searchQuery} />}
                      </TableCell>
                      <TableCell className="font-mono text-slate-500 py-3">/{product.slug}</TableCell>
                      <TableCell className="text-center py-3">
                        <Badge className="bg-blue-50 text-[#024AE5] border-blue-200 hover:bg-blue-100 shadow-none font-bold">
                          {product.variants?.length || 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center py-3">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {product.tags?.slice(0, 2).map((t) => (
                            <Badge key={t.id} variant="outline" className="text-[11px] text-slate-600 bg-white border-slate-200 font-semibold shadow-none">
                              {t.name}
                            </Badge>
                          ))}
                          {product.tags && product.tags.length > 2 && (
                            <Badge variant="outline" className="text-[11px] text-slate-400 font-semibold shadow-none">
                              +{product.tags.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right py-3 pr-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          {archived ? (
                            <IconAction label="Restore product" tone="primary" loading={restoringId === product.id} disabled={!!restoringId} onClick={() => handleRestore(product.id)}><RotateCcw /></IconAction>
                          ) : (
                            <>
                              <IconAction label="View on site" href={`/products/${product.slug}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}><ExternalLink /></IconAction>
                              <IconAction label="Import SKUs" onClick={(e) => { e.stopPropagation(); setAppendingSkuProductId({ id: product.id, attributes: activeAttributes }); }}><FileSpreadsheet /></IconAction>
                              <IconAction label="Edit product" tone="primary" onClick={(e) => { e.stopPropagation(); setEditingProduct(product); }}><Edit2 /></IconAction>
                              <IconAction label="Delete or archive product" tone="danger" onClick={() => setConfirmDelete({ kind: "product", id: product.id, name: product.title })}><Trash2 /></IconAction>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>

                    {/* Expandable Sub-Row for SKUs */}
                    {isExpanded && (() => {
                      const activeFilter = attributeFilters[product.id] || "all";
                      const skuSearch = (skuSearchQueries[product.id] || "").trim().toLowerCase();
                      const stockFilter = skuStockFilters[product.id] || "all";
                      const prodAttributes = product.attributes || product.tags || [];

                      // 1. Stable Deterministic Sorting so order NEVER jumps on updates
                      const sortedVariants = [...(product.variants || [])].sort((a, b) => {
                        if (a.created_at && b.created_at && a.created_at !== b.created_at) {
                          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                        }
                        return (a.sku || "").localeCompare(b.sku || "", undefined, { numeric: true, sensitivity: "base" });
                      });

                      // 2. Multi-Criteria Filtering (Active Series, Stock Status, and Keyword Search)
                      const filteredVariants = sortedVariants.filter(v => {
                        if (v.is_archived) return false;

                        // Series / Attribute filter
                        if (activeFilter !== "all") {
                          const attrMatch = (v.specifications as any)?.Attribute === activeFilter ||
                                            (v.specifications as any)?.Tag === activeFilter;
                          if (!attrMatch) return false;
                        }

                        // Stock filter
                        // In stock = something can still be sold (on hand minus reserved).
                        const sellable = (v.stock_quantity || 0) - (v.reserved_quantity || 0);
                        if (stockFilter === "in_stock" && sellable <= 0) return false;
                        if (stockFilter === "out_of_stock" && sellable > 0) return false;

                        // SKU & Dimension Search Query
                        if (skuSearch) {
                          const matchesSku = v.sku?.toLowerCase().includes(skuSearch) || v.hsn_code?.toLowerCase().includes(skuSearch);
                          const matchesSpecs = v.specifications && Object.values(v.specifications).some(val => 
                            String(val).toLowerCase().includes(skuSearch)
                          );
                          const matchesDims = [v.diameter, v.flute_length, v.overall_length, v.shank_diameter]
                            .filter(Boolean)
                            .some(dim => String(dim).includes(skuSearch));
                          if (!matchesSku && !matchesSpecs && !matchesDims) return false;
                        }

                        return true;
                      });
                      
                      // Compute dynamic dimension and custom specification columns
                      const hasDiameter = filteredVariants.some(v => v.diameter != null);
                      const hasFluteLength = filteredVariants.some(v => v.flute_length != null);
                      const hasOverallLength = filteredVariants.some(v => v.overall_length != null);
                      const hasShankDiameter = filteredVariants.some(v => v.shank_diameter != null);

                      const customSpecKeys = new Set<string>();
                      filteredVariants.forEach(v => {
                        if (v.specifications && typeof v.specifications === "object") {
                          Object.keys(v.specifications).forEach(key => {
                            if (key !== "Tag" && key !== "Attribute" && key !== "ShortDescription") {
                              customSpecKeys.add(key);
                            }
                          });
                        }
                      });
                      const dynamicSpecs = Array.from(customSpecKeys);
                      const totalColumnCount = 7 + (hasDiameter ? 1 : 0) + (hasFluteLength ? 1 : 0) + (hasOverallLength ? 1 : 0) + (hasShankDiameter ? 1 : 0) + dynamicSpecs.length;

                      const totalActiveSkus = product.variants?.filter(v => !v.is_archived).length || 0;

                      return (
                      <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b-slate-200">
                        <TableCell colSpan={6} className="p-0">
                          <div className="px-3 sm:px-10 py-4 sm:py-5 space-y-4 shadow-inner border-t border-slate-100">
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-[12px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                  <Package className="h-3.5 w-3.5 text-slate-500" />
                                  SKU Inventory Matrix
                                  <span className="normal-case tracking-normal font-medium text-slate-500">
                                    · {filteredVariants.length} of {totalActiveSkus} SKUs
                                  </span>
                                </h4>
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setBulkUpdatingProductId(product.id)}
                                    disabled={!(selectedSkus[product.id]?.length > 0)}
                                    className="h-8 text-xs border-slate-200"
                                  >
                                    Bulk Update ({selectedSkus[product.id]?.length || 0})
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => setAddingSkuProductId({ id: product.id, attributes: prodAttributes })}
                                    className="h-8 text-xs bg-[#024AE5] hover:bg-[#024AE5]/90 text-white shadow-none"
                                  >
                                    <Plus className="h-3.5 w-3.5 mr-1" /> Add SKU
                                  </Button>
                                </div>
                              </div>

                              {/* Search takes the free width; filters keep their icon inside */}
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <div className="relative flex-1 min-w-0">
                                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                                  <Input
                                    type="text"
                                    aria-label="Search SKUs"
                                    placeholder="Search SKU, HSN, size or spec…"
                                    value={skuSearchQueries[product.id] || ""}
                                    onChange={(e) => setSkuSearchQueries(prev => ({ ...prev, [product.id]: e.target.value }))}
                                    className="pl-8 h-9 text-xs w-full bg-white border-slate-200 shadow-none"
                                  />
                                </div>

                                {prodAttributes && prodAttributes.length > 0 && (
                                  <Select
                                    value={activeFilter}
                                    onValueChange={(val) => setAttributeFilters(prev => ({ ...prev, [product.id]: val }))}
                                  >
                                    <SelectTrigger className="h-9 text-xs border-slate-200 w-full sm:w-44 shadow-none bg-white gap-2" aria-label="Attribute">
                                      <Tags className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                      <span className="flex-1 text-left"><SelectValue placeholder="All Attributes" /></span>
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="all" className="text-xs">All Attributes</SelectItem>
                                      {prodAttributes.map(t => (
                                        <SelectItem key={t.id} value={t.name} className="text-xs">{t.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}

                                <Select
                                  value={stockFilter}
                                  onValueChange={(val) => setSkuStockFilters(prev => ({ ...prev, [product.id]: val as any }))}
                                >
                                  <SelectTrigger className="h-9 text-xs border-slate-200 w-full sm:w-40 shadow-none bg-white gap-2" aria-label="Stock">
                                    <Boxes className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                    <span className="flex-1 text-left"><SelectValue placeholder="All Stock" /></span>
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="all" className="text-xs">All Stock</SelectItem>
                                    <SelectItem value="in_stock" className="text-xs text-emerald-700 font-medium">In Stock (&gt;0)</SelectItem>
                                    <SelectItem value="out_of_stock" className="text-xs text-rose-600 font-medium">Out of Stock</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            <div className="border border-slate-200 rounded-lg overflow-x-auto [scrollbar-width:thin] bg-white shadow-sm">
                              <Table className="w-full text-xs min-w-[700px]">
                                <TableHeader className="bg-slate-100/50">
                                  <TableRow className="hover:bg-slate-100/50 border-b-slate-200">
                                    <TableHead className="w-10 text-center px-2">
                                      <input
                                        type="checkbox"
                                        checked={(filteredVariants.length > 0 && filteredVariants.every(v => selectedSkus[product.id]?.includes(v.id))) || false}
                                        onChange={(e) => handleSelectAllSkus(product.id, filteredVariants, e.target.checked)}
                                        className="cursor-pointer"
                                      />
                                    </TableHead>
                                    <TableHead className="font-bold text-slate-800 h-9">SKU CODE</TableHead>
                                    <TableHead className="font-bold text-slate-800 h-9 text-center">HSN</TableHead>
                                    {hasDiameter && <TableHead className="font-bold text-slate-800 h-9 text-center">DIA(D)</TableHead>}
                                    {hasFluteLength && <TableHead className="font-bold text-slate-800 h-9 text-center">FLUTE(H)</TableHead>}
                                    {hasOverallLength && <TableHead className="font-bold text-slate-800 h-9 text-center">OVERALL(L)</TableHead>}
                                    {hasShankDiameter && <TableHead className="font-bold text-slate-800 h-9 text-center">SHANK(D2)</TableHead>}
                                    {dynamicSpecs.map(spec => (
                                      <TableHead key={spec} className="font-bold text-slate-800 h-9 text-center uppercase">{specLabel(spec)}</TableHead>
                                    ))}
                                    <TableHead className="font-bold text-slate-800 h-9 text-center">LIST PRICE</TableHead>
                                    <TableHead className="font-bold text-slate-800 h-9 text-center">STOCK</TableHead>
                                    <TableHead
                                      className="font-bold text-slate-800 h-9 text-center whitespace-nowrap"
                                      title="Minimum SKU Quantity / Trigger Quantity / Minimum Order Quantity"
                                    >
                                      MIN / TRIGGER / MOQ
                                    </TableHead>
                                    <TableHead className="font-bold text-slate-800 h-9 text-right pr-4">ACTIONS</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {filteredVariants.length === 0 ? (
                                    <TableRow>
                                      <TableCell colSpan={totalColumnCount} className="text-center py-5 text-slate-500 font-medium">No SKUs match the current filter.</TableCell>
                                    </TableRow>
                                  ) : (
                                    filteredVariants.map((v) => (
                                      <TableRow key={v.id} className="hover:bg-slate-50/60 border-b-slate-100">
                                        <TableCell className="text-center px-2">
                                          <input
                                            type="checkbox"
                                            checked={selectedSkus[product.id]?.includes(v.id) || false}
                                            onChange={(e) => handleSelectSku(product.id, v.id, e.target.checked)}
                                            className="cursor-pointer"
                                          />
                                        </TableCell>
                                        <TableCell className="font-mono font-bold text-[#024AE5] py-2.5"><Highlight text={v.sku} query={skuSearch || searchQuery} /></TableCell>
                                        <TableCell className="text-center font-mono py-2.5 text-slate-600">
                                          {v.hsn_code ? <Highlight text={v.hsn_code} query={skuSearch} /> : <span className="text-slate-300">—</span>}
                                        </TableCell>
                                        {hasDiameter && <TableCell className="text-center font-medium py-2.5 text-slate-600">{v.diameter ?? "-"}</TableCell>}
                                        {hasFluteLength && <TableCell className="text-center font-medium py-2.5 text-slate-600">{v.flute_length ?? "-"}</TableCell>}
                                        {hasOverallLength && <TableCell className="text-center font-medium py-2.5 text-slate-600">{v.overall_length ?? "-"}</TableCell>}
                                        {hasShankDiameter && <TableCell className="text-center font-medium py-2.5 text-slate-600">{v.shank_diameter ?? "-"}</TableCell>}
                                        {dynamicSpecs.map(spec => (
                                          <TableCell key={spec} className="text-center font-medium py-2.5 text-slate-600">
                                            {(v.specifications as any)?.[spec] ?? "-"}
                                          </TableCell>
                                        ))}
                                        <TableCell className="text-center font-mono font-semibold py-2.5 text-slate-900">₹{v.list_price.toFixed(2)}</TableCell>
                                        <TableCell className="text-center py-2.5">
                                          {v.stock_quantity > 0 ? (
                                            <span
                                              className="inline-flex items-center text-[#3C8B4F] font-bold text-[12px] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100"
                                              title={`On hand: ${v.stock_quantity} | Reserved for open orders: ${v.reserved_quantity ?? 0} | Available to sell: ${Math.max(0, v.stock_quantity - (v.reserved_quantity ?? 0))}`}
                                            >
                                              {v.stock_quantity} Units
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center text-rose-600 font-bold text-[12px] bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                                              Out of Stock
                                            </span>
                                          )}
                                          {(v.reserved_quantity ?? 0) > 0 && (
                                            <div className="text-[11px] text-amber-700 font-medium mt-0.5 whitespace-nowrap">
                                              {v.reserved_quantity} reserved · {Math.max(0, v.stock_quantity - (v.reserved_quantity ?? 0))} available
                                            </div>
                                          )}
                                        </TableCell>
                                        <TableCell className="text-center py-2.5">
                                          <span
                                            className="inline-flex items-center text-slate-700 font-bold text-[12px] bg-slate-100 px-2 py-0.5 rounded border border-slate-200 whitespace-nowrap"
                                            title={`Minimum SKU Quantity: ${v.min_quantity ?? 0} | Trigger Quantity: ${v.trigger_quantity ?? 0} | Minimum Order Quantity: ${v.min_order_quantity ?? 1}`}
                                          >
                                            {v.min_quantity ?? 0} / {v.trigger_quantity ?? 0} / {v.min_order_quantity ?? 1}
                                          </span>
                                        </TableCell>
                                        <TableCell className="text-right pr-4">
                                          <IconAction label="View stock audit log" onClick={() => setViewingStockLogVariant({ variant: v, productTitle: product.title })}><History /></IconAction>
                                          <IconAction label="Edit SKU" tone="primary" onClick={() => setEditingSku({ variant: v, attributes: (product.attributes || product.tags || []) })}><Edit2 /></IconAction>
                                          <IconAction label="Delete or archive SKU" tone="danger" onClick={() => setConfirmDelete({ kind: "sku", id: v.id, name: v.sku })}><Trash2 /></IconAction>
                                        </TableCell>
                                      </TableRow>
                                    ))
                                  )}
                                </TableBody>
                              </Table>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                      );
                    })()}
                  </React.Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
        </div>
      </div>

      {/* Add Product / CSV Upload Dialog Modal */}
      <ProductUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          refreshProducts();
        }}
        treeNodes={treeNodes}
        availableTags={availableTags}
      />

      {editingProduct && (
        <ProductEditModal
          isOpen={true}
          onClose={() => {
            setEditingProduct(null);
            refreshProducts();
          }}
          product={editingProduct}
          treeNodes={treeNodes}
          availableAttributes={activeAttributes}
          availableTags={activeAttributes}
        />
      )}

      {addingSkuProductId && (
        <AddSkuModal
          isOpen={true}
          onClose={() => {
            setAddingSkuProductId(null);
            refreshProducts();
          }}
          productId={addingSkuProductId.id}
          availableAttributes={addingSkuProductId.attributes}
          availableTags={addingSkuProductId.attributes}
        />
      )}

      {editingSku && (
        <EditSkuModal
          isOpen={true}
          onClose={() => {
            setEditingSku(null);
            refreshProducts();
          }}
          variant={editingSku.variant}
          availableAttributes={editingSku.attributes}
          availableTags={editingSku.attributes}
        />
      )}

      {appendingSkuProductId && (
        <AppendSkuModal
          isOpen={true}
          onClose={() => {
            setAppendingSkuProductId(null);
            refreshProducts();
          }}
          productId={appendingSkuProductId.id}
          availableAttributes={appendingSkuProductId.attributes}
          availableTags={appendingSkuProductId.attributes}
        />
      )}

      {bulkUpdatingProductId && (
        <BulkUpdateModal
          isOpen={true}
          onClose={() => {
            setBulkUpdatingProductId(null);
            setSelectedSkus(prev => ({ ...prev, [bulkUpdatingProductId]: [] }));
          }}
          selectedVariantIds={selectedSkus[bulkUpdatingProductId] || []}
          onSuccess={() => {
            refreshProducts();
          }}
        />
      )}

      {viewingStockLogVariant && (
        <SkuStockLogModal
          isOpen={true}
          onClose={() => setViewingStockLogVariant(null)}
          variant={viewingStockLogVariant.variant}
          productTitle={viewingStockLogVariant.productTitle}
          onStockUpdated={() => refreshProducts()}
        />
      )}

      <ConfirmActionDialog
        open={!!confirmDelete}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title={confirmDelete?.kind === "sku" ? `Delete SKU ${confirmDelete.name}?` : `Delete "${confirmDelete?.name ?? ""}"?`}
        description={
          confirmDelete?.kind === "sku"
            ? "If this SKU has stock history it is archived instead: hidden from the store, its logs kept."
            : "Deletes the product family and all its SKUs. If it has orders, invoices, quotes or stock history it is archived instead: hidden from the store and new documents, history kept, and you can restore it later."
        }
        confirmLabel={confirmDelete?.kind === "sku" ? "Delete SKU" : "Delete or archive"}
        busyLabel="Deleting…"
        onConfirm={() => (confirmDelete?.kind === "sku" ? runDeleteSku(confirmDelete.id) : runDeleteProduct(confirmDelete!.id))}
      />
    </div>
  );
}
