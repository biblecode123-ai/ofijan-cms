import { Heart } from "lucide-react";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border/40 bg-background mt-auto">
      <div className="px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>&copy; {year} Ofijan. All rights reserved.</p>
        <p className="flex items-center gap-1">
          Made with <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500" /> by Ofijan Team
        </p>
      </div>
    </footer>
  );
}
