"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { ApiError, fetchProfile, patchProfile } from "@/lib/api";
import { toast } from "react-toastify";
import { useAuth } from "@/hooks/useAuth";
import { isBuiltInExpenseCategoryName } from "@/utils/financeUtils";
import type { CustomCategoryDef } from "@/lib/types";
import {
  DEFAULT_PARENT_GROUPS,
  MAX_CUSTOM_SUBCATEGORIES,
  MAX_PARENT_GROUPS,
} from "@/lib/categoryGroups";

function normalizeDefsFromApi(
  raw: unknown,
): CustomCategoryDef[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomCategoryDef[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const c = item.trim();
      if (c) out.push({ category: c, categoryGroup: null });
    } else if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      const rawName: unknown =
        typeof o.category === "string"
          ? o.category
          : typeof o.name === "string"
            ? o.name
            : o.name && typeof o.name === "object"
              ? // tolerate accidental nesting: { name: { name: "Coffee" } }
                (o.name as any).name
              : "";
      const cat = typeof rawName === "string" ? rawName.trim() : "";
      if (!cat) continue;
      const rawGroup: unknown =
        typeof o.categoryGroup === "string"
          ? o.categoryGroup
          : typeof o.group === "string"
            ? o.group
            : o.group && typeof o.group === "object"
              ? (o.group as any).group ?? (o.group as any).name
              : o.categoryGroup ?? o.group;
      const g =
        typeof rawGroup === "string"
          ? rawGroup
          : typeof rawGroup === "number"
            ? String(rawGroup)
            : rawGroup == null
              ? null
              : null;
      out.push({
        category: cat,
        categoryGroup:
          g == null || String(g).trim() === "" ? null : String(g).trim(),
      });
    }
  }
  /** Final safety: never return non-string categories. */
  return out
    .map((d) => ({
      category: String(d.category ?? "").trim(),
      categoryGroup:
        d.categoryGroup == null || String(d.categoryGroup).trim() === ""
          ? null
          : String(d.categoryGroup).trim(),
    }))
    .filter((d) => d.category.length > 0);
}

export function useCustomCategories() {
  const { user, loading: authLoading } = useAuth();
  const [parentGroups, setParentGroups] = useState<string[]>([
    ...DEFAULT_PARENT_GROUPS,
  ]);
  const [customCategoryDefs, setCustomCategoryDefs] = useState<
    CustomCategoryDef[]
  >([]);
  const [customSources, setCustomSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const customCategoryLabels = useMemo(
    () => customCategoryDefs.map((d) => d.category),
    [customCategoryDefs],
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setParentGroups([...DEFAULT_PARENT_GROUPS]);
      setCustomCategoryDefs([]);
      setCustomSources([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const p = await fetchProfile();
        if (cancelled) return;
        setParentGroups(
          p.parentGroups?.length ? p.parentGroups : [...DEFAULT_PARENT_GROUPS],
        );
        setCustomCategoryDefs(normalizeDefsFromApi(p.customCategories));
        setCustomSources(p.customSources ?? []);
      } catch (err) {
        if (!cancelled && err instanceof ApiError) toast.error(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, authLoading]);

  const persist = useCallback(
    async (patch: {
      parentGroups?: string[];
      customCategories?: CustomCategoryDef[];
      customSources?: string[];
    }) => {
      const p = await patchProfile(patch);
      setParentGroups(
        p.parentGroups?.length ? p.parentGroups : [...DEFAULT_PARENT_GROUPS],
      );
      setCustomCategoryDefs(normalizeDefsFromApi(p.customCategories));
      setCustomSources(p.customSources ?? []);
    },
    [],
  );

  const addCustomCategory = async (
    category: string,
    categoryGroup: string,
  ) => {
    const trimmed = String(category ?? "")
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
    const g = String(categoryGroup ?? "")
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
    if (!trimmed || !g) return;
    if (isBuiltInExpenseCategoryName(trimmed.toLowerCase())) {
      toast.error(
        `“${trimmed}” is already available as a built-in subcategory.`,
      );
      throw new Error("duplicate-builtin");
    }
    if (customCategoryDefs.length >= MAX_CUSTOM_SUBCATEGORIES) {
      toast.error(
        `Maximum ${MAX_CUSTOM_SUBCATEGORIES} custom subcategories reached.`,
      );
      throw new Error("limit");
    }
    if (
      customCategoryDefs.some(
        (d) => d.category.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      toast.error("Subcategory already exists!");
      throw new Error("duplicate");
    }
    if (!parentGroups.some((x) => x.toLowerCase() === g.toLowerCase())) {
      toast.error("Choose a valid group.");
      throw new Error("bad-group");
    }
    try {
      await persist({
        customCategories: [
          ...customCategoryDefs,
          { category: trimmed, categoryGroup: g },
        ],
        customSources,
      });
      toast.success(`Subcategory "${trimmed}" added.`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to save category",
      );
      throw err;
    }
  };

  const addCustomSource = async (source: string) => {
    const trimmed = source.trim();
    if (!trimmed) return;
    if (
      customSources.some((s) => s.toLowerCase() === trimmed.toLowerCase())
    ) {
      toast.error("Income source already exists!");
      throw new Error("duplicate");
    }
    try {
      await persist({
        customSources: [...customSources, trimmed],
      });
      toast.success(`Income source "${trimmed}" added successfully!`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to save source",
      );
      throw err;
    }
  };

  const deleteCustomCategory = async (category: string) => {
    const key = String(category ?? "")
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim()
      .toLowerCase();
    try {
      await persist({
        customCategories: customCategoryDefs.filter(
          (d) => d.category.trim().toLowerCase() !== key,
        ),
      });
      toast.success(`Subcategory "${category}" removed from profile.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update");
    }
  };

  const deleteCustomSource = async (sourceName: string) => {
    try {
      await persist({
        customSources: customSources.filter((s) => s !== sourceName),
      });
      toast.success(`Income source "${sourceName}" deleted successfully!`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update");
    }
  };

  /** Replace full parent-group list after validation server-side */
  const setParentGroupsList = async (next: string[]) => {
    if (next.length > MAX_PARENT_GROUPS) {
      toast.error(`Maximum ${MAX_PARENT_GROUPS} groups.`);
      return;
    }
    await persist({
      parentGroups: next,
      customCategories: customCategoryDefs,
      customSources,
    });
  };

  return {
    parentGroups,
    customCategories: customCategoryLabels,
    customCategoryDefs,
    customSources,
    addCustomCategory,
    addCustomSource,
    deleteCustomCategory,
    deleteCustomSource,
    setParentGroupsList,
    loading,
    MAX_PARENT_GROUPS,
    MAX_CUSTOM_SUBCATEGORIES,
  };
}
