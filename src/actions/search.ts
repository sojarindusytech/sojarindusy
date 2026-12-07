"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthContext, isAdminRole } from "@/lib/auth-guard";
import { APPROVAL_STATUSES } from "@/lib/constants";
import { fetchCustomerOrdersList } from "@/actions/order";
import { fetchCustomerInvoices } from "@/actions/invoice";
import { fetchCustomerPayments } from "@/actions/payment";
import { fetchCustomerRfqsList } from "@/actions/rfq";
import { fetchCustomerDebitNotes } from "@/actions/debit-note";
import { listCreditNotes } from "@/actions/credit-note";
import { cleanCatalogQuery, findInCatalog } from "@/lib/server/catalog-search";

export interface SearchHit {
  group: string;
  label: string;
  sub?: string | null;
  href: string;
  /** Loading placeholder for the page it opens (lib/skeleton-hint.ts). */
  skeleton?: string;
}

const PER_GROUP = 5;

/** Strip characters that would break a PostgREST `or=(…ilike…)` filter. */
const clean = (q: string) => q.replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
const qp = (q: string) => `?q=${encodeURIComponent(q)}`;
const has = (q: string, ...vals: (string | null | undefined)[]) => vals.some((v) => v?.toLowerCase().includes(q));

/**
 * Header search for every portal. Admins search the whole database; a customer only their own
 * documents (through the same loaders their pages use, so the same visibility rules apply);
 * the manufacturing partner only purchase orders. Every hit links to the page with ?q= set,
 * which those pages read as their own search box.
 */
export async function globalSearch(raw: string): Promise<SearchHit[]> {
  const q = clean(raw ?? "");
  if (q.length < 2) return [];
  const ctx = await getAuthContext();
  if (!ctx) return [];

  if (isAdminRole(ctx.role)) return adminSearch(q);
  if (ctx.role === "manufacturer") return manufacturerSearch(q);
  if (ctx.approvalStatus !== APPROVAL_STATUSES.APPROVED) return [];
  return customerSearch(q);
}

/** Store search, open to everyone: active categories, products and SKUs (no prices or stock). */
export async function catalogSearch(raw: string): Promise<SearchHit[]> {
  const { categories, products, skus } = await findInCatalog(cleanCatalogQuery(raw), PER_GROUP);
  return [
    ...categories.map(({ category, path }) => ({ group: "Categories", label: category.name, href: `/products/${path}` })),
    ...products.map((p) => ({ group: "Products", label: p.title, href: `/products/${p.slug}`, skeleton: "product" })),
    ...skus.map((s) => ({
      group: "SKUs",
      label: s.sku,
      sub: s.product.title,
      // Opens the product with its SKU table filtered to this code.
      href: `/products/${s.product.slug}?sku=${encodeURIComponent(s.sku)}`,
      skeleton: "product",
    })),
  ];
}

async function adminSearch(q: string): Promise<SearchHit[]> {
  const db = createAdminClient() as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  const like = `%${q}%`;
  const or = (...cols: string[]) => cols.map((c) => `${c}.ilike.${like}`).join(",");
  const run = async <T,>(p: PromiseLike<{ data: T[] | null }>) => ((await p).data ?? []) as T[];

  const [skus, products, customers, orders, invoices, quotes, rfqs, payments, credits, debits, pos] = await Promise.all([
    run<{ sku: string; hsn_code: string | null; products: { title: string } | null }>(
      db.from("product_variants").select("sku, hsn_code, products(title)").eq("is_archived", false).or(or("sku", "hsn_code")).limit(PER_GROUP)
    ),
    run<{ title: string; slug: string }>(db.from("products").select("title, slug").or(or("title", "slug")).limit(PER_GROUP)),
    run<{ company_name: string | null; first_name: string | null; last_name: string | null; email: string | null; gstin: string | null }>(
      db.from("profiles").select("company_name, first_name, last_name, email, gstin").eq("role", "customer")
        .or(or("company_name", "first_name", "last_name", "email", "gstin", "mobile")).limit(PER_GROUP)
    ),
    run<{ order_number: string; status: string }>(db.from("orders").select("order_number, status").or(or("order_number", "awb_number")).limit(PER_GROUP)),
    run<{ invoice_number: string; po_number: string | null }>(db.from("invoices").select("invoice_number, po_number").or(or("invoice_number", "po_number")).limit(PER_GROUP)),
    run<{ quote_number: string; company_name: string }>(db.from("quotes").select("quote_number, company_name").or(or("quote_number", "company_name")).limit(PER_GROUP)),
    run<{ rfq_number: string; item_name: string }>(db.from("rfqs").select("rfq_number, item_name").or(or("rfq_number", "company_name", "item_name")).limit(PER_GROUP)),
    run<{ receipt_number: string; payer_name: string }>(db.from("payments").select("receipt_number, payer_name").or(or("receipt_number", "payer_name", "reference")).limit(PER_GROUP)),
    run<{ credit_note_number: string; invoice_number: string }>(db.from("credit_notes").select("credit_note_number, invoice_number").or(or("credit_note_number", "invoice_number")).limit(PER_GROUP)),
    run<{ debit_note_number: string; invoice_number: string }>(db.from("debit_notes").select("debit_note_number, invoice_number").or(or("debit_note_number", "invoice_number")).limit(PER_GROUP)),
    run<{ order_number: string; sku_code: string }>(db.from("purchase_orders").select("order_number, sku_code").or(or("order_number", "sku_code", "product_title")).limit(PER_GROUP)),
  ]);

  return [
    ...skus.map((s) => ({ group: "SKUs", label: s.sku, sub: [s.products?.title, s.hsn_code && `HSN ${s.hsn_code}`].filter(Boolean).join(" · "), href: `/admin/products${qp(s.sku)}` })),
    ...products.map((p) => ({ group: "Products", label: p.title, sub: `/${p.slug}`, href: `/admin/products${qp(p.title)}` })),
    ...customers.map((c) => {
      const name = [c.first_name, c.last_name].filter(Boolean).join(" ");
      return { group: "Customers", label: c.company_name || name || c.email || "Customer", sub: [name, c.gstin].filter(Boolean).join(" · "), href: `/admin/customers${qp(c.company_name || c.email || q)}` };
    }),
    ...orders.map((o) => ({ group: "Orders", label: o.order_number, sub: o.status, href: `/admin/orders${qp(o.order_number)}` })),
    ...invoices.map((i) => ({ group: "Invoices", label: i.invoice_number, sub: i.po_number && `PO ${i.po_number}`, href: `/admin/invoices${qp(i.invoice_number)}` })),
    ...quotes.map((x) => ({ group: "Quotes", label: x.quote_number, sub: x.company_name, href: `/admin/quotes${qp(x.quote_number)}` })),
    ...rfqs.map((r) => ({ group: "RFQs", label: r.rfq_number, sub: r.item_name, href: `/admin/rfqs${qp(r.rfq_number)}` })),
    ...payments.map((p) => ({ group: "Payments", label: p.receipt_number, sub: p.payer_name, href: `/admin/payments-received${qp(p.receipt_number)}` })),
    ...credits.map((c) => ({ group: "Credit notes", label: c.credit_note_number, sub: `Against ${c.invoice_number}`, href: `/admin/credit-notes${qp(c.credit_note_number)}` })),
    ...debits.map((d) => ({ group: "Debit notes", label: d.debit_note_number, sub: `Against ${d.invoice_number}`, href: `/admin/debit-notes${qp(d.debit_note_number)}` })),
    ...pos.map((p) => ({ group: "Purchase orders", label: p.order_number, sub: p.sku_code, href: `/admin/purchase-orders${qp(p.order_number)}` })),
  ];
}

async function manufacturerSearch(q: string): Promise<SearchHit[]> {
  const like = `%${q}%`;
  const { data } = await (createAdminClient() as any) // eslint-disable-line @typescript-eslint/no-explicit-any
    .from("purchase_orders")
    .select("order_number, sku_code, product_title")
    .or(`order_number.ilike.${like},sku_code.ilike.${like},product_title.ilike.${like}`)
    .limit(10);
  return ((data ?? []) as { order_number: string; sku_code: string; product_title: string | null }[]).map((p) => ({
    group: "Purchase orders",
    label: p.order_number,
    sub: [p.sku_code, p.product_title].filter(Boolean).join(" · "),
    href: `/manufacturer${qp(p.order_number)}`,
  }));
}

async function customerSearch(raw: string): Promise<SearchHit[]> {
  const q = raw.toLowerCase();
  const like = `%${raw}%`;
  type SkuHit = { sku: string; products: { title: string; slug: string } };
  const [orders, invoices, payments, rfqs, debits, credits, products]: [
    Awaited<ReturnType<typeof fetchCustomerOrdersList>>,
    Awaited<ReturnType<typeof fetchCustomerInvoices>>,
    Awaited<ReturnType<typeof fetchCustomerPayments>>,
    Awaited<ReturnType<typeof fetchCustomerRfqsList>>,
    Awaited<ReturnType<typeof fetchCustomerDebitNotes>>,
    Awaited<ReturnType<typeof listCreditNotes>>,
    SkuHit[],
  ] = await Promise.all([
    fetchCustomerOrdersList(),
    fetchCustomerInvoices(),
    fetchCustomerPayments(),
    fetchCustomerRfqsList(),
    fetchCustomerDebitNotes(),
    listCreditNotes(true).catch(() => []),
    // Catalogue: active products by title, or the product owning a matching SKU.
    (createAdminClient() as any) // eslint-disable-line @typescript-eslint/no-explicit-any
      .from("product_variants")
      .select("sku, products!inner(title, slug, is_active)")
      .eq("is_archived", false)
      .eq("products.is_active", true)
      .ilike("sku", like)
      .limit(PER_GROUP)
      .then((r: { data: unknown[] | null }) => (r.data ?? []) as { sku: string; products: { title: string; slug: string } }[]),
  ]);

  const top = <T,>(rows: T[]) => rows.slice(0, PER_GROUP);
  return [
    ...top(orders.filter((o) => has(q, o.order_number, o.awb_number, ...(o.items ?? []).map((i) => i.sku)))).map((o) => ({
      group: "Orders", label: o.order_number, sub: o.status, href: `/dashboard/orders${qp(o.order_number)}`,
    })),
    ...top(invoices.filter((i) => has(q, i.invoice_number, i.po_number))).map((i) => ({
      group: "Invoices", label: i.invoice_number, sub: i.po_number && `PO ${i.po_number}`, href: `/dashboard/invoices${qp(i.invoice_number)}`,
    })),
    ...top(debits.filter((d) => has(q, d.debit_note_number, d.invoice_number))).map((d) => ({
      group: "Debit notes", label: d.debit_note_number, sub: `Against ${d.invoice_number}`, href: `/dashboard/invoices${qp(d.debit_note_number)}`,
    })),
    ...top(credits.filter((c) => has(q, c.credit_note_number, c.invoice_number))).map((c) => ({
      group: "Credit notes", label: c.credit_note_number, sub: `Against ${c.invoice_number}`, href: `/dashboard/credit-notes${qp(c.credit_note_number)}`,
    })),
    ...top(payments.filter((p) => has(q, p.receipt_number, p.reference))).map((p) => ({
      group: "Payments", label: p.receipt_number, sub: p.reference, href: `/dashboard/payments${qp(p.receipt_number)}`,
    })),
    ...top(rfqs.filter((r) => has(q, r.rfq_number, r.item_name))).map((r) => ({
      group: "RFQs", label: r.rfq_number, sub: r.item_name, href: `/dashboard/rfqs${qp(r.rfq_number)}`,
    })),
    ...products.map((v) => ({ group: "Products", label: v.sku, sub: v.products.title, href: `/products/${v.products.slug}` })),
  ];
}
