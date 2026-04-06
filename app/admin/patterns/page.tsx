import { PatternLibraryBrowser } from "@/components/admin/pattern-library-browser";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pattern library | Admin",
};

export default function AdminPatternsPage() {
  return <PatternLibraryBrowser variant="page" />;
}
