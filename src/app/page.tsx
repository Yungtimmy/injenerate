import type { Metadata } from "next";
import { Landing } from "@/components/Landing";

export const metadata: Metadata = {
  title: "INJENERATE",
  description:
    "A pfp builder for the Injective community. Choose every part of your head and save the PNG to use anywhere you show up on Injective.",
};

export default function Page() {
  return <Landing />;
}
