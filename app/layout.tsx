import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scripture Synthesis Engine — Audit & Motif Arc Explorer",
  description:
    "Local-first forensic Biblical Synthesis Engine applying a Rule -> Case Audit -> Cohesive Arc methodology over a verified KJV corpus.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-amber-200/70 selection:text-stone-900">
        {children}
      </body>
    </html>
  );
}
