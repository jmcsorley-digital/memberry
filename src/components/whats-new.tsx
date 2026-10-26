import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ANNOUNCEMENTS, loadReadIds, markRead, pickAnnouncement, type Announcement } from "@/lib/announcements";

export function WhatsNew({ collapsed }: { collapsed: boolean }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [item, setItem] = useState<Announcement | null>(null);
  const [hidden, setHidden] = useState(false); // no replacement within the same visit
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!id) return;
      setUserId(id);
      setItem(pickAnnouncement(ANNOUNCEMENTS, loadReadIds(id)));
    });
  }, []);

  if (!item || !userId) return null;

  const acknowledge = () => markRead(userId, item.id);
  const openDetails = () => {
    acknowledge();
    setOpen(true);
  };
  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o) setHidden(true);
  };

  const dialog = (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> What’s new
          </p>
          <DialogTitle>{item.title}</DialogTitle>
          <DialogDescription className="leading-relaxed">{item.details}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {item.link && (
            <Button asChild>
              <Link to={item.link.to} onClick={() => onOpenChange(false)}>{item.link.label}</Link>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (hidden) return dialog;

  if (collapsed) {
    return (
      <>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={openDetails} aria-label={`What’s new: ${item.title}`} className="relative mx-auto">
              <Sparkles className="h-4 w-4" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">What’s new</TooltipContent>
        </Tooltip>
        {dialog}
      </>
    );
  }

  return (
    <>
      <section aria-label="What’s new" className="relative mx-2 rounded-2xl bg-secondary p-4 text-secondary-foreground">
        <button
          type="button"
          onClick={() => { acknowledge(); setHidden(true); }}
          aria-label="Dismiss update"
          className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-background/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> What’s new
        </p>
        <p className="mt-2 pr-6 text-sm font-bold text-foreground">{item.title}</p>
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.summary}</p>
        <Button size="sm" className="mt-3 h-9 w-full" onClick={openDetails}>See what’s new</Button>
      </section>
      {dialog}
    </>
  );
}
