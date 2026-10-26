import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Puzzle, Download } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/extension")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Chrome extension — Memberry" }] }),
  component: ExtensionPage,
});

function ExtensionPage() {
  const download = () => {
    fetch("/youtube-university-extension.zip")
      .then((r) => {
        if (!r.ok) throw new Error(`Download failed: ${r.status}`);
        return r.blob();
      })
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "youtube-university-extension.zip";
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch((err) => toast.error(err.message));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-md bg-primary/10 p-2 text-primary">
            <Puzzle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold">Capture from YouTube in one click</h2>
            <p className="text-sm text-muted-foreground">
              Install the extension so the video you're watching becomes a quiz without leaving YouTube.
            </p>
          </div>
        </div>
        <Button className="mt-4 gap-1.5" onClick={download}>
          <Download className="h-4 w-4" /> Download extension (.zip)
        </Button>
      </Card>
      <Card className="p-6">
        <h3 className="font-semibold">Install</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Unzip the download.</li>
          <li>Open <code className="rounded bg-muted px-1">chrome://extensions</code>.</li>
          <li>Turn on <span className="font-medium">Developer mode</span>.</li>
          <li>Click <span className="font-medium">Load unpacked</span> and pick the unzipped folder.</li>
          <li>Pin the extension. On any YouTube video, click it to capture.</li>
        </ol>
      </Card>
    </div>
  );
}