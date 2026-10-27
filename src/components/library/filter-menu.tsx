import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type FilterOption = { value: string; label: string; count: number };

/** Multi-select popover with optional search, selected checks and counts. */
export function FilterMenu({
  label, plural, options, selected, onChange, searchable,
}: {
  label: string;
  plural: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  searchable?: boolean;
}) {
  const names = options.filter((o) => selected.includes(o.value)).map((o) => o.label);
  const summary = names.length === 0 ? `All ${plural}` : names.length === 1 ? names[0] : `${names.length} selected`;
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={cn("h-9 max-w-60 justify-between gap-2 rounded-full bg-card font-normal", selected.length && "border-primary/60")} aria-label={`${label}: ${summary}`}>
          <span className="text-muted-foreground">{label}</span>
          <span className="truncate font-medium text-foreground">{summary}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          {searchable && <CommandInput placeholder={`Search ${label.toLowerCase()}…`} />}
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const on = selected.includes(o.value);
                return (
                  <CommandItem key={o.value} value={`${o.label} ${o.value}`} onSelect={() => toggle(o.value)} aria-selected={on}>
                    <Check className={cn("h-4 w-4", on ? "opacity-100 text-primary" : "opacity-0")} />
                    <span className="flex-1 truncate">{o.label}</span>
                    <span className="text-xs text-muted-foreground">{o.count}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {selected.length > 0 && (
            <div className="border-t border-border p-1">
              <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>Clear {label.toLowerCase()}</Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
