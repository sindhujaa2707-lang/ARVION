"use client";

import * as React from "react";
import { Bell, Check, CheckCheck, Trash2, AlertTriangle, Info, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/v0/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/v0/ui/popover";
import { ScrollArea } from "@/components/v0/ui/scroll-area";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

export type NotificationType = "info" | "success" | "warning" | "error";

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
}

const typeConfig: Record<NotificationType, { icon: typeof Info; className: string }> = {
  info: { icon: Info, className: "text-blue-500 bg-blue-500/10" },
  success: { icon: CheckCircle2, className: "text-emerald-500 bg-emerald-500/10" },
  warning: { icon: AlertTriangle, className: "text-amber-500 bg-amber-500/10" },
  error: { icon: XCircle, className: "text-red-500 bg-red-500/10" },
};

const mockNotifications: Notification[] = [
  {
    id: "1",
    type: "warning",
    title: "Delay Risk Increased",
    message: "EV Battery Assembly Line shows rising delay probability.",
    timestamp: new Date(Date.now() - 1000 * 60 * 15),
    read: false,
    actionUrl: "/dashboard/projects",
  },
  {
    id: "2",
    type: "success",
    title: "Inspection Completed",
    message: "API Manufacturing Unit inspection marked as completed.",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2),
    read: false,
    actionUrl: "/dashboard/inspections",
  },
  {
    id: "3",
    type: "info",
    title: "New Document Uploaded",
    message: "Progress report uploaded for Advanced Semiconductor Facility.",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5),
    read: true,
    actionUrl: "/dashboard/documents",
  },
];

export function NotificationCenter() {
  const [notifications, setNotifications] = React.useState<Notification[]>(mockNotifications);
  const [open, setOpen] = React.useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
          <span className="sr-only">{unreadCount} unread notifications</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end" sideOffset={8}>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {unreadCount} new
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllAsRead} className="h-8 text-xs">
                <CheckCheck className="mr-1 size-3.5" />
                Mark all read
              </Button>
            )}
          </div>
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 rounded-full bg-muted p-3">
              <Bell className="size-6 text-muted-foreground" />
            </div>
            <p className="font-medium">All caught up!</p>
            <p className="text-sm text-muted-foreground">No new notifications</p>
          </div>
        ) : (
          <>
            <ScrollArea className="h-[400px]">
              <div className="divide-y">
                {notifications.map((notification) => {
                  const config = typeConfig[notification.type];
                  const Icon = config.icon;

                  return (
                    <div
                      key={notification.id}
                      className={cn(
                        "group relative flex gap-3 p-4 transition-colors hover:bg-muted/50",
                        !notification.read && "bg-primary/5"
                      )}
                    >
                      <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", config.className)}>
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className={cn("text-sm", !notification.read && "font-semibold")}>
                            {notification.title}
                          </p>
                          {!notification.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {notification.message}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDistanceToNow(notification.timestamp, { addSuffix: true })}
                        </p>
                      </div>
                      <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        {!notification.read && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => markAsRead(notification.id)}
                          >
                            <Check className="size-3.5" />
                            <span className="sr-only">Mark as read</span>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => deleteNotification(notification.id)}
                        >
                          <Trash2 className="size-3.5" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
            <div className="border-t p-2">
              <Button variant="ghost" size="sm" onClick={clearAll} className="w-full text-muted-foreground">
                Clear all notifications
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

