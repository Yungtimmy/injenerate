import type { Metadata } from "next";
import { cookies } from "next/headers";
import { UploadLogin } from "@/components/UploadLogin";
import { UploadManager } from "@/components/UploadManager";
import { isUploadAuthorized, UPLOAD_COOKIE } from "@/lib/upload-auth";
import { currentManifest } from "@/lib/manifest-disk";
import "@/app/upload/upload.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Upload · INJENERATE",
  description: "Password-protected trait upload and editor for the INJENERATE studio.",
  robots: { index: false, follow: false },
};

export default async function UploadPage() {
  const jar = await cookies();
  if (!isUploadAuthorized(jar.get(UPLOAD_COOKIE)?.value)) {
    return <UploadLogin />;
  }
  const manifest = await currentManifest();
  return <UploadManager initialManifest={manifest} />;
}
