"use client";
import { useProgressRouter } from "@/lib/progress";

import { Highlight } from "@/components/common/Highlight";
import { toolSize } from "@/lib/tool-size";
import { PageTitle } from "@/components/common/PageTitle";
import { useEffect, useState, useMemo } from "react";
import { prefetchFormData } from "@/lib/use-form-data";
import { getPoManufacturerOptions } from "@/actions/purchase-order";
import { PurchaseOrder, PurchaseOrderStatus } from "@/types/database.types";
import { updatePurchaseOrderStatus } from "@/actions/purchase-order";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Truck,
  Package,
  Clock,
  CheckCircle2,
  Search,
  Calendar,
  AlertCircle,
  Loader2,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  FilePlus2,
  FileDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isWithinDateRange } from "@/lib/date-range";
import { DateRangeFilter, useDateRangeFilter } from "@/components/common/DateRangeFilter";
import { LoadErrorCard } from "@/components/common/LoadErrorCard";
import { useUrlState } from "@/lib/use-url-state";
import { downloadCsv } from "@/lib/csv";
import toast from "react-hot-toast";
import { PurchaseOrderFormModal } from "./PurchaseOrderFormModal";
import { PaginationBar, usePagination } from "@/components/common/Pagination";

interface AdminPurchaseOrdersClientProps {
  initialOrders: PurchaseOrder[];
  loadError?: string | null;
}

const manufacturerName = (po: PurchaseOrder) =>
  po.manufacturer
    ? po.manufacturer.company_name ||
      `${po.manufacturer.first_name ?? ""} ${po.manufacturer.last_name ?? ""}`.trim() ||
      po.manufacturer.email ||
      "Manufacturer"
    : "Not assigned";

export function AdminPurchaseOrdersClient({
  initialOrders,
  loadError = null,
}: AdminPurchaseOrdersClientProps) {
  const router = useProgressRouter();
  const [creating, setCreating] = useState(false);
  // Warm the create forms' data so they open ready.
  useEffect(() => {
    prefetchFormData(getPoManufacturerOptions).catch(() => {});
  }, []);
  const [orders, setOrders] = useState<PurchaseOrder[]>(initialOrders);
  // Re-sync after router.refresh() (e.g. a PO was just created) without an effect.
  const [syncedInitial, setSyncedInitial] = useState(initialOrders);
  if (syncedInitial !== initialOrders) {
    setSyncedInitial(initialOrders);
    setOrders(initialOrders);
  }
  // Filters live in the URL: they survive reload / Back and can be shared as a link.
  const [tab, setActiveTab] = useUrlState("tab", "active");
  const activeTab: "active" | "past" = tab === "past" ? "past" : "active";
  const [searchQuery, setSearchQuery] = useUrlState("q");
  const [statusFilter, setStatusFilter] = useUrlState("status", "all");
  const [manufacturerFilter, setManufacturerFilter] = useUrlState("maker", "all");
  const dates = useDateRangeFilter();

  // Confirmation Modal for receiving order
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);
  const [receiveNotes, setReceiveNotes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  // Status change loading map
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Split Active and Past Orders
  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "Placed" || o.status === "Dispatched / In Transit"
      ),
    [orders]
  );

  const pastOrders = useMemo(
    () => orders.filter((o) => o.status === "Received"),
    [orders]
  );

  const currentList = activeTab === "active" ? activeOrders : pastOrders;

  // Filtered by search query and the placed-date range
  const matchesFilters = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (o: PurchaseOrder) => {
      const matchesSearch =
        !q ||
        o.order_number?.toLowerCase().includes(q) ||
        o.sku_code?.toLowerCase().includes(q) ||
        o.product_title?.toLowerCase().includes(q);

      // Filter on the same date the DATE column renders.
      const matchesDate = isWithinDateRange(
        o.placed_at || o.created_at,
        dates.range,
        dates.from,
        dates.to
      );

      const matchesMaker =
        manufacturerFilter === "all" ||
        (manufacturerFilter === "none" ? !o.manufacturer_id : o.manufacturer_id === manufacturerFilter);

      return matchesSearch && matchesDate && matchesMaker;
    };
  }, [searchQuery, dates.range, dates.from, dates.to, manufacturerFilter]);

  // Manufacturers that appear on any PO, for the filter.
  const manufacturerOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const o of orders) if (o.manufacturer_id && !seen.has(o.manufacturer_id)) seen.set(o.manufacturer_id, manufacturerName(o));
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [orders]);

  // The status filter only narrows the Active tab (Placed / In Transit); Past is all Received.
  const filteredOrders = useMemo(
    () =>
      currentList.filter(
        (o) => matchesFilters(o) && (activeTab === "past" || statusFilter === "all" || o.status === statusFilter)
      ),
    [currentList, matchesFilters, activeTab, statusFilter]
  );

  const exportCsv = () =>
    downloadCsv(
      `purchase-orders-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["PO #", "Date", "Product", "SKU", "Manufacturer", "Order qty", "Status"],
      filteredOrders.map((o) => [
        o.order_number, (o.placed_at || o.created_at || "").slice(0, 10), o.product_title ?? "", o.sku_code ?? "",
        manufacturerName(o), o.order_quantity ?? 0, o.status,
      ])
    );
  // The cards follow the search and date filters (each card keeps its own Active / Past scope).
  const shownActive = useMemo(() => activeOrders.filter(matchesFilters), [activeOrders, matchesFilters]);
  const shownPast = useMemo(() => pastOrders.filter(matchesFilters), [pastOrders, matchesFilters]);

  const pager = usePagination(filteredOrders, `${activeTab}|${searchQuery}|${statusFilter}|${manufacturerFilter}|${dates.key}`);

  // Aggregate Metrics
  const totalActiveUnits = shownActive.reduce(
    (acc, curr) => acc + (curr.order_quantity || 0),
    0
  );
  const totalPastUnits = shownPast.reduce(
    (acc, curr) => acc + (curr.order_quantity || 0),
    0
  );

  const handleStatusChange = async (
    po: PurchaseOrder,
    newStatus: PurchaseOrderStatus
  ) => {
    if (newStatus === po.status) return;

    // If changing to Received, open confirmation modal to explain auto-stock credit
    if (newStatus === "Received") {
      setReceivingOrder(po);
      setReceiveNotes("");
      return;
    }

    try {
      setUpdatingOrderId(po.id);
      const res = await updatePurchaseOrderStatus(po.id, newStatus);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`PO ${po.order_number} status updated to ${newStatus}`);
        setOrders((prev) =>
          prev.map((item) =>
            item.id === po.id
              ? {
                  ...item,
                  status: newStatus,
                  dispatched_at:
                    newStatus === "Dispatched / In Transit"
                      ? new Date().toISOString()
                      : item.dispatched_at,
                }
              : item
          )
        );
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleConfirmReceive = async () => {
    if (!receivingOrder) return;

    try {
      setIsUpdating(true);
      const res = await updatePurchaseOrderStatus(
        receivingOrder.id,
        "Received",
        receiveNotes.trim() || undefined
      );

      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          `Order received! Automatically credited +${receivingOrder.order_quantity} units to SKU stock.`
        );
        setOrders((prev) =>
          prev.map((item) =>
            item.id === receivingOrder.id
              ? {
                  ...item,
                  status: "Received",
                  received_at: new Date().toISOString(),
                  notes: receiveNotes.trim() || item.notes,
                }
              : item
          )
        );
        setReceivingOrder(null);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to receive order");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      {creating && (
        <PurchaseOrderFormModal
          onOpenChange={setCreating}
          onCreated={() => {
            setCreating(false);
            router.refresh();
          }}
        />
      )}

      {/* Title & Description */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <PageTitle icon={Truck}>Purchase Orders</PageTitle>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-1.5" onClick={exportCsv} disabled={!!loadError || filteredOrders.length === 0}>
            <FileDown className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => setCreating(true)} className="gap-1.5 shrink-0" disabled={!!loadError}>
            <FilePlus2 className="h-4 w-4" />
            New Purchase Order
          </Button>
        </div>
      </div>

      {loadError && <LoadErrorCard message={loadError} />}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border border-slate-200 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Active Production POs</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-0.5">
                {shownActive.length}
              </h3>
              <p className="text-[12px] text-amber-600 font-medium mt-0.5">
                Awaiting factory delivery
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Units on Order</p>
              <h3 className="text-2xl font-bold text-[#024AE5] mt-0.5">
                {totalActiveUnits}
              </h3>
              <p className="text-[12px] text-slate-400 font-medium mt-0.5">
                Units ordered from manufacturer
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-[#024AE5]">
              <Package className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Past Received Orders</p>
              <h3 className="text-2xl font-bold text-emerald-700 mt-0.5">
                {shownPast.length}
              </h3>
              <p className="text-[12px] text-emerald-600 font-medium mt-0.5">
                {totalPastUnits} units credited into stock
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs & Search Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-4">
        <div className="flex flex-col-reverse gap-3">
          {/* Active vs Past Orders Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-lg w-fit border border-slate-200/80">
            <button
              onClick={() => setActiveTab("active")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer",
                activeTab === "active"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              <span>Active Orders</span>
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[11px] font-mono bg-amber-50 text-amber-700 border border-amber-200">
                {shownActive.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("past")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer",
                activeTab === "past"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Past Orders</span>
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[11px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                {shownPast.length}
              </span>
            </button>
          </div>

          {/* Search + filters on top; the Active/Past switch sits below */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            {/* Search Box */}
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                type="text"
                placeholder="Search by PO #, SKU, or Title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-9 text-xs bg-slate-50/50 border-slate-200 focus:bg-white"
              />
            </div>

            {activeTab === "active" && (
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 text-xs bg-slate-50/50 border-slate-200 w-full sm:w-[170px]" aria-label="Status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">All Active</SelectItem>
                  <SelectItem value="Placed" className="text-xs">Placed</SelectItem>
                  <SelectItem value="Dispatched / In Transit" className="text-xs">Dispatched / In Transit</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={manufacturerFilter} onValueChange={setManufacturerFilter}>
              <SelectTrigger className="h-9 text-xs bg-slate-50/50 border-slate-200 w-full sm:w-[170px]" aria-label="Manufacturer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">All Manufacturers</SelectItem>
                <SelectItem value="none" className="text-xs">Not assigned</SelectItem>
                {manufacturerOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id} className="text-xs">{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Date filter on the order's placed date */}
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <DateRangeFilter state={dates} />
            </div>
          </div>
        </div>

        {/* Purchase Orders Table */}
        <div className="border border-slate-200 rounded-lg overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/90 text-slate-700 text-xs">
              <TableRow className="border-b border-slate-200">
                <TableHead className="font-bold whitespace-nowrap">PO NUMBER</TableHead>
                <TableHead className="font-bold whitespace-nowrap">PRODUCT / SKU</TableHead>
                <TableHead className="font-bold whitespace-nowrap">MANUFACTURER</TableHead>
                <TableHead className="font-bold whitespace-nowrap">SPECIFICATIONS</TableHead>
                <TableHead className="font-bold text-center whitespace-nowrap">TARGET QTY</TableHead>
                <TableHead className="font-bold text-center whitespace-nowrap">TRIGGER QTY</TableHead>
                <TableHead className="font-bold text-center whitespace-nowrap">STOCK AT TRIGGER</TableHead>
                <TableHead className="font-bold text-center whitespace-nowrap bg-blue-50/50 text-[#024AE5]">
                  ORDER QTY
                </TableHead>
                <TableHead className="font-bold text-center whitespace-nowrap">STATUS</TableHead>
                <TableHead className="font-bold text-center whitespace-nowrap">CHANGE STATUS</TableHead>
                <TableHead className="font-bold whitespace-nowrap">DATE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={11}
                    className="py-12 text-center text-slate-500"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                        <Truck className="h-5 w-5" />
                      </div>
                      <p className="font-semibold text-slate-700">
                        {activeTab === "active"
                          ? "No active purchase orders pending."
                          : "No past received orders found."}
                      </p>
                      <p className="text-[12px] text-slate-400">
                        Orders are auto-generated when an SKU's stock falls to or below its trigger quantity.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                pager.pageItems.map((po) => {
                  const specs = po.specifications || {};
                  const specItems = Object.entries(specs).filter(
                    ([k, v]) => v && k !== "Tag"
                  );
                  const isBusy = updatingOrderId === po.id;

                  return (
                    <TableRow
                      key={po.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      {/* PO Number */}
                      <TableCell className="font-mono font-bold text-slate-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                          {po.order_number}
                        </span>
                      </TableCell>

                      {/* Product Title & SKU */}
                      <TableCell className="whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {toolSize(po.variant && { ...po.variant, specifications: specs }, po.product_title)}
                        </div>
                        <div className="font-mono text-[12px] text-[#024AE5] font-bold">
                          <Highlight text={po.sku_code} query={searchQuery} />
                        </div>
                      </TableCell>

                      {/* Manufacturer */}
                      <TableCell className="whitespace-nowrap text-slate-700">
                        {po.manufacturer ? (
                          <span className="font-semibold">
                            {po.manufacturer.company_name || `${po.manufacturer.first_name ?? ""} ${po.manufacturer.last_name ?? ""}`.trim() || po.manufacturer.email || "Manufacturer"}
                          </span>
                        ) : (
                          <span className="text-slate-400" title="Not sent to one manufacturer: every manufacturer account can see it">Not assigned</span>
                        )}
                      </TableCell>

                      {/* Specs */}
                      <TableCell className="min-w-[180px]">
                        {specItems.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {specItems.slice(0, 3).map(([k, v]) => (
                              <span
                                key={k}
                                className="inline-flex shrink-0 items-center gap-1 text-[11px] bg-slate-50 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 whitespace-nowrap"
                              >
                                <span className="font-semibold">{k}:</span>
                                <span>{String(v)}</span>
                              </span>
                            ))}
                            {specItems.length > 3 && (
                              <span className="text-[11px] text-slate-400">
                                +{specItems.length - 3} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[12px]">
                            Standard Specs
                          </span>
                        )}
                      </TableCell>

                      {/* Target stock level (Minimum SKU Quantity) */}
                      <TableCell className="text-center font-semibold text-slate-700 whitespace-nowrap">
                        {po.min_quantity} Units
                      </TableCell>

                      {/* Trigger threshold snapshot: target - trigger = order qty */}
                      <TableCell className="text-center font-semibold text-slate-700 whitespace-nowrap">
                        {po.trigger_quantity ?? 0} Units
                      </TableCell>

                      {/* Actual Quantity at trigger */}
                      <TableCell className="text-center whitespace-nowrap">
                        <span className="inline-flex items-center text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded font-mono font-bold text-[12px]">
                          {po.actual_quantity} Units
                        </span>
                      </TableCell>

                      {/* Order Quantity (Difference) */}
                      <TableCell className="text-center whitespace-nowrap bg-blue-50/30">
                        <span className="inline-flex items-center text-[#024AE5] font-bold text-xs bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
                          +{po.order_quantity} Units
                        </span>
                      </TableCell>

                      {/* Status Badge */}
                      <TableCell className="text-center whitespace-nowrap">
                        {po.status === "Placed" && (
                          <Badge
                            variant="outline"
                            className="bg-amber-50 text-amber-700 border-amber-200 text-[12px] font-semibold"
                          >
                            <Clock className="w-3 h-3 mr-1" />
                            Placed
                          </Badge>
                        )}
                        {po.status === "Dispatched / In Transit" && (
                          <Badge
                            variant="outline"
                            className="bg-blue-50 text-blue-700 border-blue-200 text-[12px] font-semibold"
                          >
                            <Truck className="w-3 h-3 mr-1" />
                            Dispatched
                          </Badge>
                        )}
                        {po.status === "Received" && (
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[12px] font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Received
                          </Badge>
                        )}
                      </TableCell>

                      {/* Status Action Dropdown */}
                      <TableCell className="text-center whitespace-nowrap">
                        {po.status === "Received" ? (
                          <span className="text-[12px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            Received
                          </span>
                        ) : (
                          <Select
                            value={po.status}
                            disabled={isBusy}
                            onValueChange={(val) =>
                              handleStatusChange(po, val as PurchaseOrderStatus)
                            }
                          >
                            <SelectTrigger className="h-7 text-xs bg-white border-slate-200 min-w-[140px]">
                              {isBusy ? (
                                <div className="flex items-center gap-1.5">
                                  <Loader2 className="h-3 w-3 animate-spin text-slate-500" />
                                  <span>Updating...</span>
                                </div>
                              ) : (
                                <SelectValue />
                              )}
                            </SelectTrigger>
                            <SelectContent className="bg-white text-xs border-slate-200 shadow-md">
                              <SelectItem value="Placed" className="text-amber-700 font-medium">
                                Placed
                              </SelectItem>
                              <SelectItem
                                value="Dispatched / In Transit"
                                className="text-blue-700 font-medium"
                              >
                                Dispatched
                              </SelectItem>
                              <SelectItem
                                value="Received"
                                className="text-emerald-700 font-medium"
                              >
                                Received to us
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>

                      {/* Date */}
                      <TableCell className="whitespace-nowrap text-slate-500 text-[12px]">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          <span>
                            {new Date(po.placed_at || po.created_at).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        <PaginationBar state={pager} noun="purchase orders" />
      </div>

      {/* Confirmation Dialog When Marking Order as Received */}
      <Dialog
        open={Boolean(receivingOrder)}
        onOpenChange={(open) => !open && setReceivingOrder(null)}
      >
        <DialogContent className="max-w-md bg-white p-6">
          <DialogHeader>
            <div className="flex items-center gap-2 text-emerald-600 mb-1">
              <ShieldCheck className="h-5 w-5" />
              <DialogTitle className="text-base font-bold text-slate-900">
                Confirm Goods Receipt & Automatic Stock Credit
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500">
              Marking this purchase order as Received will increment inventory and create an audit log.
            </DialogDescription>
          </DialogHeader>

          {receivingOrder && (
            <div className="space-y-4 py-2 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">PO Number:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {receivingOrder.order_number}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">SKU Code:</span>
                  <span className="font-mono font-bold text-[#024AE5]">
                    {receivingOrder.sku_code}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Units to Add:</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    +{receivingOrder.order_quantity} Units
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                  Receipt Notes / Inspection Remark (Optional)
                </Label>
                <Input
                  placeholder="e.g. Received batch #482 at warehouse, quality verified."
                  value={receiveNotes}
                  onChange={(e) => setReceiveNotes(e.target.value)}
                  className="h-9 text-xs border-slate-200"
                />
              </div>

              <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded text-[12px] text-blue-800 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#024AE5]" />
                <span>
                  This will log a <strong>RESTOCK</strong> movement in the SKU Inventory Ledger with reference to {receivingOrder.order_number} and move this order to <strong>Past Orders</strong>.
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReceivingOrder(null)}
              disabled={isUpdating}
              className="text-xs border-slate-200"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmReceive}
              disabled={isUpdating}
              className="bg-[#024AE5] hover:bg-[#0238B0] text-white text-xs font-bold gap-1.5"
            >
              {isUpdating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Processing Restock...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Confirm & Restock SKU</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
