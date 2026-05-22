import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Outreach Studio",
  description: "Review-first recruiter outreach with owner-only Gmail SMTP sending, editing, and queued delivery.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
