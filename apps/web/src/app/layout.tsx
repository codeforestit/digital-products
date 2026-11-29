import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digital Product Store",
  description: "E-Commerce Web Application for Digital Products in Bangladesh",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
