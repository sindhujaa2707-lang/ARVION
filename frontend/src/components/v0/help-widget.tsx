"use client";

import * as React from "react";
import { HelpCircle, Book, MessageCircle, FileText, ExternalLink, Search, Keyboard, Video } from "lucide-react";
import { Button } from "@/components/v0/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/v0/ui/popover";
import { Input } from "@/components/v0/ui/input";
import { cn } from "@/lib/utils";

const helpItems = [
  {
    icon: Book,
    title: "Documentation",
    description: "Browse user guides and tutorials",
    href: "#",
  },
  {
    icon: Video,
    title: "Video Tutorials",
    description: "Watch step-by-step walkthroughs",
    href: "#",
  },
  {
    icon: FileText,
    title: "API Reference",
    description: "Technical documentation for developers",
    href: "#",
  },
  {
    icon: MessageCircle,
    title: "Contact Support",
    description: "Get help from our support team",
    href: "#",
  },
];

const shortcuts = [
  { keys: ["Ctrl", "K"], description: "Open command palette" },
  { keys: ["Ctrl", "B"], description: "Toggle sidebar" },
  { keys: ["Ctrl", ","], description: "Open settings" },
];

export function HelpWidget() {
  const [open, setOpen] = React.useState(false);
  const [showShortcuts, setShowShortcuts] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "/" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon">
          <HelpCircle className="size-5" />
          <span className="sr-only">Help</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end" sideOffset={8}>
        <div className="border-b p-4">
          <h3 className="mb-3 font-semibold">Help & Resources</h3>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search help articles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="p-2">
          {helpItems.map((item) => (
            <a
              key={item.title}
              href={item.href}
              className="flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-muted"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </div>
              <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            </a>
          ))}
        </div>

        <div className="border-t p-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowShortcuts(!showShortcuts)}
            className="w-full justify-start gap-2"
          >
            <Keyboard className="size-4" />
            Keyboard Shortcuts
          </Button>
        </div>

        {showShortcuts && (
          <div className="border-t bg-muted/30 p-3">
            <div className="space-y-2">
              {shortcuts.map((shortcut, index) => (
                <div key={index} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{shortcut.description}</span>
                  <div className="flex items-center gap-1">
                    {shortcut.keys.map((key, i) => (
                      <kbd
                        key={i}
                        className={cn(
                          "inline-flex h-5 min-w-[20px] items-center justify-center rounded border bg-background px-1.5 font-mono text-[10px] font-medium",
                          "border-border shadow-[0_1px_0_1px_rgba(0,0,0,0.04)]"
                        )}
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t p-3">
          <p className="text-center text-xs text-muted-foreground">
            Arvion • Demo UI • System Status:{" "}
            <span className="font-medium text-emerald-600">Operational</span>
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

