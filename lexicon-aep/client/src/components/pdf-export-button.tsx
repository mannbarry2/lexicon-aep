import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

interface PDFExportButtonProps {
  className?: string;
}

export function PDFExportButton({ className }: PDFExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    if (isExporting) return; // Prevent multiple clicks
    setIsExporting(true);
    try {
      // The address is for the owner only, so the request has to carry the sign-in
      const response = await apiRequest("GET", "/api/export/pdf");
      const address = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = address;
      link.download = "aep-lexicon-book.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(address), 60_000);
    } catch (error) {
      console.error("Error exporting PDF:", error);
      toast({
        title: "Export failed",
        description: "The book could not be made. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      onClick={handleExport}
      variant="outline"
      size="sm"
      className={cn("bg-ink text-white hover:bg-panel border-0", className)}
      disabled={isExporting}
    >
      <FileText className="h-4 w-4 mr-2" />
      {isExporting ? "Making the book..." : "Download the book (PDF)"}
    </Button>
  );
}