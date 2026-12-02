import { notFound } from "next/navigation";
import { ExperienceVisibilityPreview } from "./ExperienceVisibilityPreview";

export default function ExperienceVisibilityPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ExperienceVisibilityPreview />;
}
