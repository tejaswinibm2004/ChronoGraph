import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChronoGraph · Temporal GraphRAG for Enterprise Forensics",
  description:
    "Ask questions across years of Slack, Git and Jira history and get a cited, chronological forensic narrative.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
