"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      offset="1rem"
      className="pointer-events-none [&_[data-sonner-toast]]:pointer-events-auto"
      toastOptions={{
        classNames: {
          toast: "bg-background border border-border text-foreground shadow-lg",
          description: "text-muted-foreground",
          actionButton: "bg-primary text-primary-foreground",
          cancelButton: "bg-muted text-muted-foreground",
        },
      }}
    />
  );
}
