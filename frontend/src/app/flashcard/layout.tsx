import { SiteHeader } from "@/components/shell/site-header";
import { FeatureDrawer } from "@/components/shell/feature-drawer";

export default function FlashcardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <FeatureDrawer />
    </div>
  );
}
