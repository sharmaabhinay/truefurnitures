import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { FiShoppingBag } from "react-icons/fi";
import { where } from "firebase/firestore";
import { COL, fsWatch } from "@/lib/db/firestore";
import { useAuth } from "@/lib/auth/auth-context";
import { playReminderSound } from "@/components/admin/reminder-watcher";

type OrderRow = { id: string; order_number?: string; total?: number | string; created_at?: string; shipping_name?: string; customer_name?: string };

/**
 * Alerts signed-in staff the moment a new order is placed: chime, on-screen
 * alert with a link to the order, and a system notification when the tab is
 * in the background. Only orders created after the page opened are announced.
 */
export function NewOrderWatcher() {
  const { isStaff, user } = useAuth();
  const navigate = useNavigate();
  const seen = useRef<Set<string>>(new Set());
  const audioRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!isStaff || !user) return;
    const since = new Date().toISOString();
    let first = true;
    const unlock = () => {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) { audioRef.current ??= new Ctx(); void audioRef.current.resume().catch(() => undefined); }
      if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission().catch(() => undefined);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    const off = fsWatch<OrderRow>(COL.orders, (rows) => {
      for (const o of rows) {
        if (seen.current.has(o.id)) continue;
        seen.current.add(o.id);
        if (first) continue;
        const label = o.order_number ?? "New order";
        const who = o.customer_name ?? o.shipping_name;
        const amount = o.total != null ? `₹${Number(o.total).toLocaleString("en-IN")}` : "";
        const description = [who, amount].filter(Boolean).join(" · ");
        playReminderSound(audioRef.current);
        toast(`New order ${label}`, {
          icon: <FiShoppingBag />,
          duration: 60_000,
          description: description || "Open it to confirm the build slot.",
          action: { label: "Open", onClick: () => void navigate({ to: "/admin/orders/$id", params: { id: o.id } }) },
        });
        if (document.hidden && "Notification" in window && Notification.permission === "granted") {
          try {
            const n = new Notification(`New order ${label}`, { body: description, tag: `order-${o.id}` });
            n.onclick = () => { window.focus(); void navigate({ to: "/admin/orders/$id", params: { id: o.id } }); };
          } catch { /* some mobile browsers disallow page notifications */ }
        }
      }
      first = false;
    }, () => toast.error("New-order alerts disconnected. Please refresh."), where("created_at", ">=", since));
    return () => {
      off();
      seen.current.clear();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      void audioRef.current?.close().catch(() => undefined);
      audioRef.current = null;
    };
  }, [isStaff, user?.uid, navigate]);

  return null;
}
