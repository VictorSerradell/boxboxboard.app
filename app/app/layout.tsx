// /app/app/layout.tsx
// Metadata específica para la ruta /app

import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "Season Planner",
  description:
    "Browse all iRacing series for the current season. Filter by license, category, setup type and owned content. Plan your schedule and export to Google Calendar.",
  openGraph: {
    title: "BoxBoxBoard — iRacing Season Planner",
    description:
      "Browse all iRacing series, track rotations and schedules for the current season.",
  },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
