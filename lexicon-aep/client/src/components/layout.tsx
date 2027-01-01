import { ReactNode } from "react";
import { Sidebar, MobileNavigation } from "@/components/navigation";
import { SiteFooter } from "@/components/site-footer";
import { Header } from "@/components/header";
import FeedbackSurvey from "@/components/feedback-survey";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header - visible on all screens */}
      <Header />
      
      <div className="flex flex-1">
        {/* Main content area */}
        <div className="flex-1 overflow-auto flex flex-col">
          <main className="p-0 flex-1">
            {children}
          </main>
          
          <SiteFooter />
        </div>
      </div>
      
      {/* Feedback Survey - disabled for now (component preserved) */}
      {/* <FeedbackSurvey /> */}
    </div>
  );
}
