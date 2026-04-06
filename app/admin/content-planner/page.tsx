import ContentPlannerClient from "./content-planner-client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Content planner | Admin",
};

export default function ContentPlannerPage() {
  return <ContentPlannerClient />;
}
