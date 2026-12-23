import type { Metadata } from "next";
import { KitchenApp } from "@/components/KitchenApp";
import { listSavedCharacters } from "@/lib/saved-store";
import "@/app/kitchen/kitchen.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kitchen · INJENERATE",
  description: "Gallery of characters saved from the INJENERATE studio.",
};

export default async function KitchenPage() {
  const rows = await listSavedCharacters();
  return <KitchenApp rows={rows} view="characters" />;
}
