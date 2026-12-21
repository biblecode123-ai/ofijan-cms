"use client";

import React from "react";
import Link from "next/link";
import type { BoardGroup, BoardSlot, SlotState } from "@/lib/ads-system/board";
import { formatNumber } from "@/lib/ads-system/format";
import { cn } from "@/lib/utils";

const STATE_LABEL: Record<SlotState, string> = {
  on_air: "On air",
  booked: "Booked",
  paused: "Paused",
  open: "Open",
  off: "Turned off",
};

/** Fill of a slot, by state. Booked slots are hatched: reserved, not live yet. */
const SLOT_CLASS: Record<SlotState, string> = {
  on_air: "bg-[#594FB6] text-white border-[#594FB6]",
  booked:
    "border-[#594FB6] text-[#3D3578] dark:text-[#CBC6F0] bg-[repeating-linear-gradient(135deg,rgba(89,79,182,.14)_0_6px,transparent_6px_12px)]",
  paused: "bg-[#E4E2EC] text-[#4A4766] border-[#CFCCDD] dark:bg-[#2A2740] dark:text-[#B9B6CF] dark:border-[#3A3654]",
  open: "border-dashed border-[#B9B5D3] text-[#6E6A8C] bg-white/60 dark:bg-transparent dark:border-[#4A4568] dark:text-[#9C98B8]",
  off: "border-dashed border-[#DAD8E4] text-[#A9A6BD] bg-transparent dark:border-[#34304A] dark:text-[#6E6A8C]",
};

export function BoardLegend() {
  const items: SlotState[] = ["on_air", "booked", "paused", "open"];
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5878] dark:text-[#A9A6BD]" aria-label="Slot states">
      {items.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("inline-block h-2.5 w-5 rounded-[3px] border", SLOT_CLASS[s])} />
          {STATE_LABEL[s]}
        </li>
      ))}
    </ul>
  );
}

function SlotBox({ slot }: { slot: BoardSlot }) {
  const lead = slot.occupants[0];
  const more = slot.occupants.length - 1;
  const strip = slot.ratio >= 3;
  const occupied = slot.state === "on_air" || slot.state === "booked" || slot.state === "paused";

  const inner = occupied && lead ? (
    <span className={cn("flex h-full min-w-0 gap-x-2 px-3", strip ? "items-center" : "flex-col justify-end pb-2.5")}>
      <span className="min-w-0 truncate font-display text-[0.95rem] font-semibold leading-tight">
        {lead.sponsor ?? lead.name}
      </span>
      <span className={cn("min-w-0 truncate text-xs", slot.state === "on_air" ? "text-white/75" : "opacity-80")}>
        {lead.sponsor ? lead.name : "Simple ad"}
        {more > 0 ? `, +${more} more` : ""}
      </span>
    </span>
  ) : (
    <span className={cn("flex h-full items-center px-3 text-xs", strip ? "" : "justify-center text-center")}>
      {slot.state === "off" ? "Turned off" : "Open to sell"}
    </span>
  );

  const box = (
    <span
      className={cn(
        "block w-full overflow-hidden rounded-[5px] border transition-[box-shadow] duration-150",
        SLOT_CLASS[slot.state],
        lead && "group-hover:shadow-[0_0_0_3px_rgba(89,79,182,.22)] group-focus-visible:shadow-[0_0_0_3px_rgba(89,79,182,.45)]",
      )}
      style={{ aspectRatio: String(slot.ratio), minHeight: strip ? 40 : undefined }}
    >
      {inner}
    </span>
  );

  return (
    <div className={cn("min-w-0", strip ? "col-span-2" : "col-span-1")}>
      {lead ? (
        <Link
          href={lead.href}
          className="group block rounded-[6px] outline-none"
          aria-label={`${slot.name}: ${STATE_LABEL[slot.state]}, ${lead.sponsor ? `${lead.sponsor}, ` : ""}${lead.name}`}
        >
          {box}
        </Link>
      ) : (
        box
      )}
      <p className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate text-[#2B2846] dark:text-[#D9D7E6]">{slot.name}</span>
        <span className="shrink-0 tabular-nums text-[#7A7694] dark:text-[#8F8BAA]" title={`${formatNumber(slot.clicks)} clicks`}>
          {slot.state === "off" ? slot.ratioLabel : `${formatNumber(slot.impressions)} imp.`}
        </span>
      </p>
    </div>
  );
}

export function PlacementBoard({ groups }: { groups: BoardGroup[] }) {
  return (
    <div className="grid gap-x-10 gap-y-9 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={`board-${g.key}`} className="min-w-0">
          <header className="mb-3 border-b border-[#DEDCE8] pb-2 dark:border-[#2E2A44]">
            <h3 id={`board-${g.key}`} className="font-display text-base font-semibold text-[#1C1934] dark:text-white">
              {g.title}
            </h3>
            <p className="text-xs text-[#7A7694] dark:text-[#8F8BAA]">{g.description}</p>
          </header>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4">
            {g.slots.map((s) => (
              <SlotBox key={s.key} slot={s} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
