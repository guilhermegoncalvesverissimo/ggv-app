import { TripsNav } from "@/components/nav/TripsNav";

export default function ViagensLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TripsNav />
      {children}
    </>
  );
}
