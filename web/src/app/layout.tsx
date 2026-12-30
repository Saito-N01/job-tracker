import type { Metadata } from "next";
import { ReloadOnRestore } from "@/components/ReloadOnRestore";
import "./globals.css";

export const metadata: Metadata = {
  title: "応募の管理",
  description: "応募先の選考状況と求人の条件を、1か所で比べて管理します。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja">
      <body>
        <ReloadOnRestore />
        {children}
      </body>
    </html>
  );
}
