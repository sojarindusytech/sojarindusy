import { fetchCustomerPayments } from "@/actions/payment";
import { fetchMyRefunds } from "@/actions/refund";
import { CustomerPaymentsView } from "@/components/customer/CustomerPaymentsView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payments & Receipts | Sojar Solutions",
  description: "Payments received and your receipts.",
};

export const dynamic = "force-dynamic";

export default async function CustomerPaymentsPage() {
  const [payments, refunds] = await Promise.all([fetchCustomerPayments(), fetchMyRefunds()]);
  return <CustomerPaymentsView payments={payments} refunds={refunds} />;
}
