"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, Moon, Sun } from "lucide-react";

/* ============================ token data ============================ */

const PALETTE = [
  {
    name: "Paper",
    token: "bg-census-paper",
    varName: "--census-paper",
    light: "#FAF9F6",
    dark: "#1C1917 (desk)",
    role: "Page ground. Every surface sits on it; nothing interactive wears it.",
  },
  {
    name: "Ink",
    token: "bg-census-ink",
    varName: "--census-ink",
    light: "#1C1917",
    dark: "#FAF9F6",
    role: "Principal figures and headings. Strong rules under section headers.",
  },
  {
    name: "Stamp green",
    token: "bg-census-stamp",
    varName: "--census-stamp",
    light: "#166534",
    dark: "raised green",
    role: "Active/approved only — success states, approved counts, focus rings. Never decoration.",
  },
  {
    name: "Dried red",
    token: "bg-census-dried",
    varName: "--census-dried",
    light: "#9F1239",
    dark: "raised red",
    role: "Loss, invalid, destructive emphasis. The negative of stamp green.",
  },
  {
    name: "Ledger grays",
    token: "bg-stone-300",
    varName: "stone scale",
    light: "#78716C · #A8A29E · #E7E5E4",
    dark: "stone scale (inverted)",
    role: "Labels, eyebrows, hairline rules, ghost marks. stone-200 borders, stone-50 fills.",
  },
  {
    name: "Brand purple",
    token: "bg-primary",
    varName: "--primary",
    light: "#594fb6",
    dark: "#6d63e0",
    role: "Interaction only — buttons, links, active nav, selection. Never a surface or rule.",
  },
];

const TYPE_SCALE = [
  { label: "Page title", example: "Student Engagement", cls: "font-serif text-3xl font-bold tracking-tight", usage: "One per page. Serif inherits the brand voice." },
  { label: "Section header", example: "Census — one mark per student", cls: "font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500", usage: "Ledger voice. Use tracking-ledgerwide for the masthead eyebrow." },
  { label: "Hero figure", example: "2,454", cls: "font-mono text-4xl md:text-5xl font-medium tabular-nums", usage: "The one number a section is about. Medium weight — mono carries authority." },
  { label: "Stat value", example: "2,454", cls: "font-mono text-2xl font-semibold tabular-nums", usage: "Stat tiles and card headline figures." },
  { label: "Body", example: "A student is counted once for the whole period.", cls: "text-sm text-stone-600 leading-relaxed", usage: "Explanations, descriptions. Inter." },
  { label: "Table header", example: "REGISTERED", cls: "font-mono text-[11px] uppercase tracking-[0.14em] text-stone-500", usage: "Built into ui/table TableHead." },
  { label: "Table figure", example: "1,500 units", cls: "font-mono text-[13px] tabular-nums", usage: "All numerals in tables align on tabular figures." },
  { label: "Meta / key", example: "1 mark = 16 students", cls: "font-mono text-[10px] text-stone-400", usage: "Printed keys, footnotes, source notes." },
];

export default function DesignTokensPage() {
  const [dark, setDark] = useState(false);
  const [demoSelect, setDemoSelect] = useState("time");

  const toggleTheme = (next: boolean) => {
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

  return (
    <div className="space-y-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Masthead */}
      <header className="flex flex-col gap-4 border-b-2 border-stone-900 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/admin/settings"
            className="mb-3 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500 hover:text-stone-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to settings
          </Link>
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-stone-500">
            Ofijan CMS · Design system
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-stone-900">
            The census language
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600">
            An ink-on-paper report: figures set like a ledger, one green mark per
            active student, purple reserved for things you can click. Every token
            on this page is live — flip the theme to check both sets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={dark ? "outline" : "default"}
            size="sm"
            onClick={() => toggleTheme(false)}
            className="gap-1.5"
          >
            <Sun className="h-4 w-4" /> Light
          </Button>
          <Button
            variant={dark ? "default" : "outline"}
            size="sm"
            onClick={() => toggleTheme(true)}
            className="gap-1.5"
          >
            <Moon className="h-4 w-4" /> Dark
          </Button>
        </div>
      </header>

      {/* Palette */}
      <section>
        <h2 className="mb-1 font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Palette
        </h2>
        <p className="mb-4 text-sm text-stone-600">
          Six tokens. Spend the boldness on stamp green; keep everything else quiet.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PALETTE.map((c) => (
            <Card key={c.name}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500">
                    {c.name}
                  </p>
                  <span className="font-mono text-[10px] text-stone-400">{c.varName}</span>
                </div>
                <div className="mt-3 flex items-end gap-3">
                  <span
                    className={`h-12 w-12 shrink-0 rounded-md border border-stone-200 ${c.token}`}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="font-mono text-sm tabular-nums text-stone-900">{c.light}</p>
                    <p className="font-mono text-[10px] text-stone-400">dark: {c.dark}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-stone-600">{c.role}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Type scale */}
      <section>
        <h2 className="mb-1 font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Type scale
        </h2>
        <p className="mb-4 text-sm text-stone-600">
          Inter for prose, JetBrains Mono for anything numeric or structural, the
          brand serif only for the page title.
        </p>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">Role</TableHead>
                  <TableHead>Rendered</TableHead>
                  <TableHead className="w-80">Usage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {TYPE_SCALE.map((t) => (
                  <TableRow key={t.label}>
                    <TableCell className="align-top font-mono text-[11px] uppercase tracking-[0.1em] text-stone-500">
                      {t.label}
                    </TableCell>
                    <TableCell className="align-middle">
                      <span className={t.cls}>{t.example}</span>
                    </TableCell>
                    <TableCell className="align-top text-xs leading-relaxed text-stone-600">
                      {t.usage}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>

      {/* Component states */}
      <section>
        <h2 className="mb-1 font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Component states
        </h2>
        <p className="mb-4 text-sm text-stone-600">
          Focus prints like a stamp: a green ring on every field. Outline buttons
          fill to ink. Purple means "clickable" and nothing else.
        </p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Buttons</CardTitle>
              <CardDescription className="text-xs">
                Primary carries brand purple; outline is ink-on-paper and fills to
                ink on hover; destructive is reserved for delete-class actions.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Button size="sm">Primary</Button>
              <Button size="sm" variant="outline">Outline</Button>
              <Button size="sm" variant="ghost">Ghost</Button>
              <Button size="sm" variant="destructive">Delete</Button>
              <Button size="sm" disabled>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Saving…
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Badges</CardTitle>
              <CardDescription className="text-xs">
                Status chips. Census tones for engagement semantics; brand tones
                where a status is platform-level.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Badge className="border-census-stamp bg-census-stamp/10 text-census-stamp">Active</Badge>
              <Badge className="border-census-dried bg-census-dried/10 text-census-dried">Failed</Badge>
              <Badge variant="outline">Draft</Badge>
              <Badge variant="secondary">Archived</Badge>
              <Badge className="border-amber-300 bg-amber-50 text-amber-800">Needs review</Badge>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Fields</CardTitle>
              <CardDescription className="text-xs">
                Tab into them — the ring is stamp green on every input, select and
                textarea. Error text is dried red; helper text is stone.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">
                  Plan name
                </label>
                <Input defaultValue="Premium 500" />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">
                  Price (ETB)
                </label>
                <Input type="number" defaultValue={500} className="font-mono tabular-nums" />
                <p className="mt-1 font-mono text-[10px] text-stone-400">Rendered in tabular mono.</p>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">
                  Trial type
                </label>
                <Select value={demoSelect} onValueChange={setDemoSelect}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="time">Time-limited</SelectItem>
                    <SelectItem value="feature">Feature-limited</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">
                  With error
                </label>
                <Input aria-invalid className="border-census-dried focus-visible:ring-census-dried" defaultValue="0" />
                <p className="mt-1 font-mono text-[10px] text-census-dried">Price must be above zero.</p>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone-500">
                  Description
                </label>
                <Textarea rows={2} defaultValue="Unlimited access to all department exams." />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Ledger table</CardTitle>
              <CardDescription className="text-xs">
                Mono tracked-caps headers, stone hairlines, tabular figures right
                aligned, stamp green for the figure that matters.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead className="text-right">Students</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">Free</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">2,447</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-stone-500">—</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Premium</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">7</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-census-stamp">0.3%</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Rules of the house */}
      <section>
        <h2 className="mb-1 font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Rules of the house
        </h2>
        <Card>
          <CardContent className="p-6">
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-stone-700">
              <li>Numbers are figures, not words — set them in tabular mono, align columns right.</li>
              <li>Stamp green is earned by data (active, approved, verified), never by design taste.</li>
              <li>Dried red marks loss and failure only; never use it for emphasis.</li>
              <li>Purple is interaction: if it does not click, it is not purple.</li>
              <li>Section headers speak in tracked caps; page titles speak in serif.</li>
              <li>Hairlines are stone-200; the only heavy rule is under the masthead.</li>
              <li>Every field shows a stamp-green ring on focus — keyboard users see the same page.</li>
              <li>Empty states give direction, errors give the fix, and neither apologizes.</li>
            </ol>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
