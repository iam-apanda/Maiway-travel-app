"use client";

/*
 * Personal packing lists, saved per set of trip kinds ("Trong nước + Đi biển")
 * and offered again when a new trip has the same or similar kinds.
 * Stored in the packing_templates table (supabase/005_packing_templates.sql),
 * so they follow the account to every device.
 */

import { useSyncExternalStore } from "react";
import { createClient } from "@/utils/supabase/client";
import type { PackingCategory, PackingItem, TripTag } from "@/lib/types";

const supabase = createClient();

export interface PackingTemplateItem {
  text: string;
  category: PackingCategory;
}

export interface SavedPacking {
  /** Sorted, so the same kinds in any order are the same list */
  tags: TripTag[];
  items: PackingTemplateItem[];
  savedAt: string;
}

let cache: SavedPacking[] | null = null;
let loading = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load() {
  loading = true;
  const { data, error } = await supabase
    .from("packing_templates")
    .select("tags, items, saved_at")
    .order("saved_at", { ascending: false });
  // Before the migration is run the table is missing: treat it as no saved lists.
  cache = error || !data
    ? []
    : data.map((r) => ({ tags: r.tags as TripTag[], items: r.items as PackingTemplateItem[], savedAt: r.saved_at as string }));
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!cache && !loading) void load();
  return () => listeners.delete(listener);
}

/** Forget the lists when the signed-in user changes. */
export function resetPackingTemplates() {
  cache = null;
  loading = false;
}

/** Saved lists, or null while loading. */
export function usePackingTemplates(): SavedPacking[] | null {
  return useSyncExternalStore(subscribe, () => cache, () => null);
}

const keyOf = (tags: TripTag[]) => [...tags].sort().join(",");

const FAILED = "Chưa lưu được danh sách. Kiểm tra mạng rồi thử lại.";

/** Saves (or replaces) the list for exactly these kinds. Returns an error message or null. */
export async function savePackingTemplate(tags: TripTag[], packing: PackingItem[]): Promise<string | null> {
  const entry: SavedPacking = {
    tags: [...tags].sort(),
    items: packing.map((p) => ({ text: p.text, category: p.category })),
    savedAt: new Date().toISOString(),
  };
  const { error } = await supabase
    .from("packing_templates")
    .upsert({ tag_key: keyOf(tags), tags: entry.tags, items: entry.items, saved_at: entry.savedAt });
  if (error) return FAILED;
  cache = [entry, ...(cache ?? []).filter((t) => keyOf(t.tags) !== keyOf(tags))];
  emit();
  return null;
}

export async function removePackingTemplate(tags: TripTag[]): Promise<string | null> {
  const { error } = await supabase.from("packing_templates").delete().eq("tag_key", keyOf(tags));
  if (error) return "Chưa xoá được danh sách. Kiểm tra mạng rồi thử lại.";
  cache = (cache ?? []).filter((t) => keyOf(t.tags) !== keyOf(tags));
  emit();
  return null;
}

export function exactTemplate(templates: SavedPacking[] | null, tags: TripTag[]) {
  return templates?.find((t) => keyOf(t.tags) === keyOf(tags));
}

/**
 * The saved list whose kinds are closest to these (shared kinds over all kinds,
 * at least half). An exact match always wins; ties go to the newest list.
 */
export function closestTemplate(templates: SavedPacking[] | null, tags: TripTag[]): SavedPacking | undefined {
  let best: SavedPacking | undefined;
  let bestScore = 0;
  for (const t of templates ?? []) {
    const union = new Set([...t.tags, ...tags]).size;
    const shared = t.tags.filter((x) => tags.includes(x)).length;
    const score = union === 0 ? 1 : shared / union;
    if (score >= 0.5 && score > bestScore) {
      best = t;
      bestScore = score;
    }
  }
  return best;
}
