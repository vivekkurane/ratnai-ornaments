"use client";

import { Search, X } from "lucide-react";
import Form from "next/form";
import { useRef } from "react";
import type { ProductListParams } from "../types";

type Option = { value: string; label: string };

export type FilterLabels = {
  search: string;
  searchPlaceholder: string;
  category: string;
  collection: string;
  availability: string;
  sort: string;
  any: string;
  apply: string;
  clear: string;
};

const selectClass =
  "h-10 w-full rounded-sm border border-input bg-white px-3 text-sm text-charcoal focus-visible:outline-2 focus-visible:outline-ring";

/**
 * GET form: works without JavaScript (Apply button) and, with JS, navigates
 * client-side as soon as a select changes.
 */
export function CatalogFilters({
  action,
  params,
  labels,
  categories,
  collections,
  availability,
  sorts,
}: {
  action: string;
  params: ProductListParams;
  labels: FilterLabels;
  categories: Option[];
  /** Omit on collection pages, where the collection is fixed by the URL. */
  collections?: Option[];
  availability: Option[];
  sorts: Option[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submit = () => formRef.current?.requestSubmit();
  const hasFilters = Boolean(
    params.q || params.category || params.collection || params.availability,
  );

  return (
    <Form
      ref={formRef}
      action={action}
      scroll={false}
      role="search"
      className="grid gap-3 rounded-sm border border-border bg-white/70 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(4,1fr)_auto]"
    >
      <div className="sm:col-span-2 lg:col-span-1">
        <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted-foreground">
          {labels.search}
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={params.q ?? ""}
            placeholder={labels.searchPlaceholder}
            maxLength={80}
            className={`${selectClass} pl-9`}
          />
        </div>
      </div>

      <Select
        name="category"
        label={labels.category}
        any={labels.any}
        value={params.category}
        options={categories}
        onChange={submit}
      />
      {collections ? (
        <Select
          name="collection"
          label={labels.collection}
          any={labels.any}
          value={params.collection}
          options={collections}
          onChange={submit}
        />
      ) : null}
      <Select
        name="availability"
        label={labels.availability}
        any={labels.any}
        value={params.availability}
        options={availability}
        onChange={submit}
      />
      <div>
        <label htmlFor="sort" className="mb-1 block text-xs font-medium text-muted-foreground">
          {labels.sort}
        </label>
        <select
          id="sort"
          name="sort"
          defaultValue={params.sort}
          onChange={submit}
          className={selectClass}
        >
          {sorts.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-end gap-2">
        <button
          type="submit"
          className="h-10 rounded-sm bg-navy px-4 text-sm font-medium text-ivory transition-colors hover:bg-navy-800"
        >
          {labels.apply}
        </button>
        {hasFilters ? (
          <a
            href={action}
            className="inline-flex h-10 items-center gap-1 rounded-sm px-2 text-sm text-gold-deep hover:underline"
          >
            <X aria-hidden="true" className="size-4" />
            {labels.clear}
          </a>
        ) : null}
      </div>
    </Form>
  );
}

function Select({
  name,
  label,
  any,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  any: string;
  value?: string;
  options: Option[];
  onChange: () => void;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <select
        id={name}
        name={name}
        defaultValue={value ?? ""}
        onChange={onChange}
        className={selectClass}
      >
        <option value="">{any}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
