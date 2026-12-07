import { BottomNav } from "@/components/bottom-nav";
import { SideNav } from "@/components/side-nav";
import { InstallPrompt } from "@/components/install-prompt";
import { SetupBanner } from "@/components/setup-banner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // Phone: one column, floating tab bar. Desktop: fixed rail + fluid content.
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl">
      <SideNav />
      <div className="min-w-0 flex-1 pb-nav">
        <SetupBanner />
        {children}
      </div>
      <InstallPrompt />
      <BottomNav />
    </div>
  );
}
