import type { Metadata } from "next";
import { KitchenApp } from "@/components/KitchenApp";
import { KitchenLogin } from "@/components/KitchenLogin";
import { requireKitchenAdmin } from "@/lib/kitchen-session";
import { listSavedCharacters } from "@/lib/saved-store";
import { kitchenAuthMode } from "@/lib/store-mode";
import "@/app/kitchen/kitchen.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trait usage · Kitchen · INJENERATE",
  description: "Trait counts from characters saved in the INJENERATE studio.",
};

export default async function KitchenTraitsPage() {
  const admin = await requireKitchenAdmin();
  if (!admin) return <KitchenLogin configured={kitchenAuthMode() !== "off"} />;
  const rows = await listSavedCharacters();
  return <KitchenApp rows={rows} view="traits" />;
}
