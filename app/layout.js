import "./globals.css";
import { Geist } from "next/font/google";
const geist = Geist({ subsets: ["latin"], display: "swap" });
export const metadata = {
  title: "LiddeScan | VeryChain Explorer",
  description: "Explore the VeryChain ecosystem.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body className={geist.className}>{children}</body>
    </html>
  );
}
