import type { Metadata } from "next";
import { KitchenApp } from "@/components/KitchenApp";
import { listSavedCharacters } from "@/lib/saved-store";
import "@/app/kitchen/kitchen.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trait usage · Kitchen · INJENERATE",
  description: "Trait counts from characters saved in the INJENERATE studio.",
};

export default async function KitchenTraitsPage() {
  const rows = await listSavedCharacters();
  return <KitchenApp rows={rows} view="traits" />;
}
