import { ReactNode, useEffect } from "react";
import { Sidebar, MobileNavigation } from "@/components/navigation";
import { SiteFooter } from "@/components/site-footer";
import { Header } from "@/components/header";
import { Helmet } from "react-helmet";
import FeedbackSurvey from "@/components/feedback-survey";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  // Determine if we're in production
  const isProduction = window.location.hostname === 'lexiconaep.barrymann.com';
  
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Google Tag Manager - only included in production */}
      {isProduction && (
        <Helmet>
          <script type="text/javascript">
          {`
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','GTM-MLVBBLZ4');
          `}
          </script>
        </Helmet>
      )}
      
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
