import type { Metadata } from "next";
import { Studio } from "@/components/Studio";

export const metadata: Metadata = {
  title: "Studio · INJENERATE",
  description: "Build an Injective character from stacked trait layers and download the PNG. Off-chain studio, v1.",
};

export default function StudioPage() {
  return <Studio />;
}
