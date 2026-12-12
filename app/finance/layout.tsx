import { WalletNav } from "@/components/nav/WalletNav";

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WalletNav />
      {children}
    </>
  );
}
