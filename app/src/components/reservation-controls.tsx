import { ActionButton } from "@/components/admin/kit";
import { cancelReservation } from "@/app/event-workflow-actions";
import { money } from "@/lib/format";

export type ReservationOrder = { id: string; quantity: number; status: string; provider: string | null; amount_cents: number; currency: string };
export type RefundState = { order_id: string; status: string };

export function ReservationControls({ orders, refunds, eventId, startsAt, cutoffHours = 24, usedOrderIds }: {
  orders: ReservationOrder[]; refunds: RefundState[]; eventId: string; startsAt: string; cutoffHours?: number; usedOrderIds: string[];
}) {
  const beforeStart = Date.parse(startsAt) > Date.now();
  return <div className="space-y-2">
    {orders.map(o => {
      const refund = refunds.find(r => r.order_id === o.id);
      const free = o.status === "free";
      const demo = o.status === "paid" && o.provider === "demo";
      const allowed = beforeStart && !usedOrderIds.includes(o.id) && (free || (demo && Date.parse(startsAt) >= Date.now() + cutoffHours * 3600000)) && !refund;
      const label = free ? "Cancel reservation" : "Request simulated refund";
      if (!allowed && !refund && o.status !== "refunded") return null;
      return <div key={o.id} className="rounded-xl border border-line p-3">
        <div className="text-sm font-semibold">{o.quantity} ticket{o.quantity === 1 ? "" : "s"} · {money(o.amount_cents, o.currency)}</div>
        {o.status === "refunded" ? <p className="text-sm text-muted">Cancelled{o.amount_cents > 0 ? " · simulated refund approved" : ""}</p>
        : refund ? <p className="text-sm text-muted">Refund request: {refund.status}</p>
        : <ActionButton run={cancelReservation.bind(null, o.id, eventId)} confirmText={free ? "Cancel this entire reservation? All tickets in this order will become invalid." : "Request a simulated refund for this entire order?"} success={free ? "Reservation cancelled" : "Refund requested"} className="mt-2 rounded-lg border border-danger/40 px-3 py-2 text-sm font-semibold text-danger">{label}</ActionButton>}
      </div>;
    })}
  </div>;
}
