import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Reader {
  email: string;
  name: string | null;
  joined: string | null;
}

/** A cell that starts with one of these could run as a formula when a spreadsheet opens it. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

/** Everyone who has given an email address or signed in with Google. Only the owner can load it. */
export function ReadersList() {
  const { data: readers, isLoading, isError } = useQuery<Reader[]>({ queryKey: ["/api/admin/readers"], staleTime: 60_000 });

  const download = () => {
    const rows = [
      ["Email", "Name", "First seen"],
      ...(readers ?? []).map((r) => [r.email, r.name ?? "", r.joined ? r.joined.slice(0, 10) : ""]),
    ];
    const address = URL.createObjectURL(
      new Blob([rows.map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = address;
    link.download = "lexicon-readers.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 60_000);
  };

  return (
    <div className="mb-6 rounded-lg bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">Readers{readers ? ` (${readers.length})` : ""}</h2>
        <Button variant="outline" onClick={download} disabled={!readers?.length} className="h-11">
          <Download className="mr-2 h-4 w-4" />
          Download as CSV
        </Button>
      </div>
      {isLoading && <p>Loading...</p>}
      {isError && <p>The list could not be loaded. Please refresh the page.</p>}
      {readers?.length === 0 && <p>Nobody has signed up yet.</p>}
      {!!readers?.length && (
        <ul className="max-h-96 divide-y divide-border overflow-auto rounded-lg border border-border">
          {readers.map((reader) => (
            <li key={reader.email} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3">
              <span className="min-w-0 break-all font-semibold">{reader.email}</span>
              <span className="text-base text-muted-foreground">
                {[reader.name, reader.joined && format(new Date(reader.joined), "d MMMM yyyy")].filter(Boolean).join(", ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
