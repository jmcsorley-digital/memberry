import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, MoreHorizontal, Plus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import {
  createCategory, renameCategory, deleteCategory, createTopic, renameTopic, deleteTopic, moveTopic, mergeTopics,
} from "@/lib/taxonomy.functions";

export type CatRow = { id: string; label: string; count: number };
export type TopicRow = { id: string; label: string; count: number; category_id: string | null };

type Status = { kind: "busy" | "ok" | "error"; text: string } | null;
type Confirm = { title: string; body: string; run: () => Promise<string> } | null;

export function ManageTagsSheet({ open, onOpenChange, categories, topics }: {
  open: boolean; onOpenChange: (o: boolean) => void; categories: CatRow[]; topics: TopicRow[];
}) {
  const qc = useQueryClient();
  const fns = {
    createCategory: useServerFn(createCategory), renameCategory: useServerFn(renameCategory), deleteCategory: useServerFn(deleteCategory),
    createTopic: useServerFn(createTopic), renameTopic: useServerFn(renameTopic), deleteTopic: useServerFn(deleteTopic),
    moveTopic: useServerFn(moveTopic), mergeTopics: useServerFn(mergeTopics),
  };
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [tab, setTab] = useState("categories");

  const run = async (fn: () => Promise<string>) => {
    setStatus({ kind: "busy", text: "Saving…" });
    try {
      const msg = await fn();
      await qc.invalidateQueries({ queryKey: ["library"] });
      await qc.invalidateQueries({ queryKey: ["learning-map"] });
      window.dispatchEvent(new Event("memberry:library-changed"));
      setStatus({ kind: "ok", text: msg });
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong" });
    }
  };

  const needle = search.trim().toLowerCase();
  const cats = categories.filter((c) => c.label.toLowerCase().includes(needle));
  const tops = topics.filter((t) => t.label.toLowerCase().includes(needle));
  const catName = new Map(categories.map((c) => [c.id, c.label]));
  const busy = status?.kind === "busy";

  const create = () => {
    const label = draft.trim();
    if (!label) return;
    void run(async () => {
      if (tab === "categories") await fns.createCategory({ data: { label } });
      else await fns.createTopic({ data: { label } });
      setDraft("");
      return `Added "${label}"`;
    });
  };

  const saveRename = (kind: "cat" | "topic") => {
    if (!editing) return;
    const { id, value } = editing;
    setEditing(null);
    void run(async () => {
      if (kind === "cat") await fns.renameCategory({ data: { id, label: value } });
      else await fns.renameTopic({ data: { id, label: value } });
      return `Renamed to "${value.trim()}"`;
    });
  };

  const nameCell = (id: string, label: string, kind: "cat" | "topic") =>
    editing?.id === id ? (
      <form className="flex flex-1 gap-1" onSubmit={(e) => { e.preventDefault(); saveRename(kind); }}>
        <Input autoFocus aria-label="New name" value={editing.value} maxLength={48} onChange={(e) => setEditing({ id, value: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEditing(null)} className="h-8" />
        <Button size="sm" type="submit" className="h-8">Save</Button>
      </form>
    ) : <span className="flex-1 truncate font-medium">{label}</span>;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Manage tags</SheetTitle>
          <SheetDescription>Organize your categories and topics. Changes show up in your Library and Learning Map.</SheetDescription>
        </SheetHeader>
        <Tabs value={tab} onValueChange={(v) => { setTab(v); setDraft(""); setEditing(null); }} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="grid grid-cols-2">
            <TabsTrigger value="categories">Categories ({categories.length})</TabsTrigger>
            <TabsTrigger value="topics">Topics ({topics.length})</TabsTrigger>
          </TabsList>
          <div className="mt-3 space-y-2">
            <Input placeholder={`Search ${tab}…`} aria-label={`Search ${tab}`} value={search} onChange={(e) => setSearch(e.target.value)} />
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); create(); }}>
              <Input placeholder={tab === "categories" ? "New category" : "New topic"} aria-label={tab === "categories" ? "New category name" : "New topic name"} value={draft} maxLength={48} onChange={(e) => setDraft(e.target.value)} />
              <Button type="submit" disabled={!draft.trim() || busy}><Plus className="h-4 w-4" />Add</Button>
            </form>
            <p role="status" aria-live="polite" className={`min-h-5 text-sm ${status?.kind === "error" ? "text-destructive" : "text-muted-foreground"}`}>
              {status?.kind === "busy" && <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />}{status?.text}
            </p>
          </div>
          <TabsContent value="categories" className="min-h-0 flex-1 overflow-y-auto">
            <ul className="divide-y divide-border">
              {cats.map((c) => (
                <li key={c.id} className="flex items-center gap-2 py-2 text-sm">
                  {nameCell(c.id, c.label, "cat")}
                  <span className="text-xs text-muted-foreground">{c.count} source{c.count === 1 ? "" : "s"}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${c.label}`} disabled={busy}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing({ id: c.id, value: c.label })}>Rename</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onSelect={() => setConfirm({
                        title: `Delete "${c.label}"?`,
                        body: c.count ? `${c.count} source${c.count === 1 ? "" : "s"} will become Uncategorized. Their study packs, quizzes, flashcards and workbooks stay exactly as they are.` : "No sources use this category.",
                        run: async () => { const r = await fns.deleteCategory({ data: { id: c.id } }); return `Deleted "${c.label}" · ${r.sources} source${r.sources === 1 ? "" : "s"} now Uncategorized`; },
                      })}>Delete…</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
              {cats.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No categories match.</li>}
            </ul>
          </TabsContent>
          <TabsContent value="topics" className="min-h-0 flex-1 overflow-y-auto">
            <ul className="divide-y divide-border">
              {tops.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2 text-sm">
                  <div className="flex min-w-0 flex-1 flex-col">
                    {nameCell(t.id, t.label, "topic")}
                    {editing?.id !== t.id && <span className="truncate text-xs text-muted-foreground">{t.category_id ? catName.get(t.category_id) : "No home category"}</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">{t.count}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${t.label}`} disabled={busy}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="max-h-80">
                      <DropdownMenuItem onSelect={() => setEditing({ id: t.id, value: t.label })}>Rename</DropdownMenuItem>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>Move to category</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
                          <DropdownMenuItem onSelect={() => void run(async () => { await fns.moveTopic({ data: { id: t.id, category_id: null } }); return `"${t.label}" has no home category`; })}>None</DropdownMenuItem>
                          {categories.map((c) => (
                            <DropdownMenuItem key={c.id} disabled={c.id === t.category_id} onSelect={() => void run(async () => { await fns.moveTopic({ data: { id: t.id, category_id: c.id } }); return `Moved "${t.label}" to ${c.label}`; })}>{c.label}</DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger disabled={topics.length < 2}>Merge into…</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
                          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Keep this topic instead</DropdownMenuLabel>
                          {topics.filter((o) => o.id !== t.id).map((o) => (
                            <DropdownMenuItem key={o.id} onSelect={() => setConfirm({
                              title: `Merge "${t.label}" into "${o.label}"?`,
                              body: `Sources tagged "${t.label}" (${t.count}) will be tagged "${o.label}" instead, without duplicates. "${t.label}" is then removed. No sources or study packs are deleted.`,
                              run: async () => { const r = await fns.mergeTopics({ data: { from_id: t.id, into_id: o.id } }); return `Merged into "${o.label}" · ${r.moved} source${r.moved === 1 ? "" : "s"} moved`; },
                            })}>{o.label}</DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onSelect={() => setConfirm({
                        title: `Delete "${t.label}"?`,
                        body: t.count ? `This topic will be removed from ${t.count} source${t.count === 1 ? "" : "s"}. The sources and their study packs stay.` : "No sources use this topic.",
                        run: async () => { await fns.deleteTopic({ data: { id: t.id } }); return `Deleted "${t.label}"`; },
                      })}>Delete…</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
              {tops.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No topics match.</li>}
            </ul>
          </TabsContent>
        </Tabs>
        <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => { const c = confirm; setConfirm(null); if (c) void run(c.run); }}>Confirm</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}
