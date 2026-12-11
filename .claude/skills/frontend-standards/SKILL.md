---
name: frontend-standards
description: Detailed frontend coding standards for HeimPath — React component patterns, state management (TanStack Query + hooks), Tailwind styling, API integration, TypeScript conventions, and code organization templates. Load this when writing or reviewing frontend code.
---

# Frontend Standards (React + TypeScript + Tailwind)

Based on [React-Ts-Best-Practices by seanpmaxwell](https://github.com/seanpmaxwell/React-Ts-Best-Practices).

## Component Pattern

Use **PascalCase** function declarations (not arrow functions). Type props with `IProps`. Do NOT specify return type.

```typescript
// PropertyCard.tsx
interface IProps {
  property: Property;
  onSelect: (property: Property) => void;
  isLoading?: boolean;
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
});

/******************************************************************************
                             Components
******************************************************************************/

/** Display property details. */
function PropertyCardHeader(props: { property: Property }) {
  const { property } = props;
  return (
    <div className="mb-4">
      <h3 className="text-lg font-semibold">{property.address}</h3>
      <p className="text-gray-600 text-sm">{property.city}</p>
    </div>
  );
}

/** Default component. Display a property card. */
function PropertyCard(props: IProps) {
  const { property, onSelect, isLoading = false } = props;
  const handleSelect = () => onSelect(property);

  return (
    <div className="bg-white rounded-lg shadow-md p-4 hover:shadow-lg">
      <PropertyCardHeader property={property} />
      <div className="flex justify-between items-center">
        <span className="text-2xl font-bold text-blue-600">
          {CURRENCY_FORMATTER.format(property.price)}
        </span>
        <button onClick={handleSelect} disabled={isLoading}
          className="px-4 py-2 bg-blue-600 text-white rounded-md">
          {isLoading ? 'Loading...' : 'View Details'}
        </button>
      </div>
    </div>
  );
}

/******************************************************************************
                              Export
******************************************************************************/

export default PropertyCard;
```

**Key Principles:**

- Constants outside component (no reinitialization)
- Extract long helpers to Functions region
- Use section comments to separate logic
- Default export at bottom with "Default component..." JSDoc
- Extract child components for related DOM blocks
- PascalCase file names: `PropertyCard.tsx`
- One component per file, keep under 200 lines
- Multi-file components: folder with `index.tsx`

## State Management — Separate Server State from UI State

### Server State: TanStack Query

**QueryClient Setup (`query/client.ts`):**

```typescript
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5 * 60 * 1000, gcTime: 10 * 60 * 1000, retry: 1, refetchOnWindowFocus: true },
  },
});
```

**Query Keys (`query/queryKeys.ts`) — factory pattern:**

```typescript
export const queryKeys = {
  properties: {
    all: ["properties"] as const,
    list: (filters?: PropertyFilter) => [...queryKeys.properties.all, "list", filters] as const,
    detail: (id: number) => [...queryKeys.properties.all, "detail", id] as const,
  },
};
```

**Query Hooks (`hooks/queries/`):**

```typescript
export function useProperty(propertyId: number) {
  return useQuery({
    queryKey: queryKeys.properties.detail(propertyId),
    queryFn: () => PropertyService.getProperty(propertyId),
    enabled: !!propertyId,
  });
}
```

**Mutation Hooks (`hooks/mutations/`):**

```typescript
export function useUpdateProperty(propertyId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (updates: Partial<Property>) =>
      PropertyService.updateProperty(propertyId, updates),
    onMutate: async (updates) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.properties.detail(propertyId) });
      const previous = queryClient.getQueryData(queryKeys.properties.detail(propertyId));
      queryClient.setQueryData(
        queryKeys.properties.detail(propertyId),
        (old: Property) => ({ ...old, ...updates }),
      );
      return { previous };
    },
    onError: (_err, _updates, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.properties.detail(propertyId), context.previous);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.properties.list() });
    },
  });
}
```

### UI State: React Hooks

- `useState` for 1-2 pieces of state
- `useSetState` when state grows (keeps state prefixed with `state`)

```typescript
const [state, setState, resetState] = useSetState({
  fileName: '', uploadProgress: 0, isUploading: false,
});
```

### Global State: Context API

- Split provider into `.provider.tsx` file
- Scope providers low (avoid unnecessary rerenders)
- Props for one-level passing; Context for multi-file / deep trees

## Styling with Tailwind

- Tailwind utilities exclusively; avoid custom CSS
- Colours come only from the theme tokens in `src/index.css` (`text-foreground`,
  `text-muted-foreground`, `text-ink-3`, `bg-muted`, `border-border`, `text-primary`,
  `bg-primary/10`, `text-destructive`, `bg-destructive/10`, `var(--chart-N)` for charts).
  Never hardcode hex in components.
- Mobile-first responsive: `sm:`, `md:`, `lg:` prefixes

**Three-colour rule (viral plan decision c, `docs/product/viral-principles-audit.md` §1.2 c,
§3.1; calm palette `docs/product/in-app-ux-redesign.md` §4.3):** black/ink text, white
background, and **one action colour, teal `primary`**, used for the one primary/buy CTA per
screen, the current or selected item, active progress and focus.

- **The only exception is one muted red (`destructive`)**: destructive actions (delete),
  high-risk flags, negative money values and form errors. Nothing else.
- No other hue anywhere: no raw Tailwind palette classes (`bg-blue-500`, `text-green-600`,
  `border-amber-200`, …) and no hex palettes. `npm run check:palette`
  (`scripts/check-palette.mjs`) fails the build on any of them.
- Status (good/OK/warning) is **icon + text**, not colour: e.g. `CheckCircle2` + "OK",
  `AlertTriangle` + "Check", an outlined `<Badge>` with a label, signed numbers ("−€120/mo").
- Notes and warning banners: `rounded-md border border-border bg-muted`, a grey icon, ink
  title, `text-muted-foreground` body (see `LegalDisclaimer`).
- Section colour coding → grey headers. Decorative icon tiles → `text-muted-foreground`
  (or teal only for the current/primary item).
- Charts: greys (`--chart-1` ink, `--chart-2`, `--chart-3`) plus teal (`--chart-4`) for the
  series the user cares about; muted red (`--chart-5`) only for losses.
- PDFs follow the same rule: ink/grey text, teal accents (`#007d70`), royal red (`#620000`)
  only for negative values (`Calculators/common/PdfHelpers.ts`).
- Light is the default theme; dark is an opt-in under Appearance. Use `tabular-nums` on money
  and figures, and format money with `formatMoney` from `@/common/utils` ("€189,000").
- Text contrast ≥ 4.5:1.

**Common Tailwind Patterns:**

```jsx
// Primary button: use <Button> (default variant = teal primary)
// Responsive grid
"grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4"
// Note / warning box
"flex gap-3 rounded-md border border-border bg-muted px-4 py-3 text-sm text-foreground"
// Selected / winning card
"rounded-lg border border-primary p-4"
// Negative money
"tabular-nums text-destructive"
```

## API Integration

**Service Pattern (singleton class using OpenAPI `request()`):**

```typescript
import { OpenAPI } from "@/client";
import { request } from "@/client/core/request";
import { PATHS } from "./common/Paths";

class PropertyServiceClass {
  async getProperty(id: string): Promise<Property> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "GET",
      url: PATHS.PROPERTIES.DETAIL(id),
    });
    return transformKeys<Property>(response); // snake_case -> camelCase
  }
}
export const PropertyService = new PropertyServiceClass();
```

**Key helpers in services:** `transformKeys<T>()` (snake->camel) and `transformKeysToSnake()` (camel->snake)

**Centralized Paths (`services/common/Paths.ts`):**

```typescript
const API_V1 = "/api/v1";
export const PATHS = {
  PROPERTIES: {
    LIST: `${API_V1}/properties`,
    DETAIL: (id: string) => `${API_V1}/properties/${id}`,
  },
};
```

## TypeScript Standards

- Strict mode, all files `.tsx` or `.ts`
- Never use `any`
- Props interfaces: `IProps` or `I[Name]Props`
- Never use `React.FC`
- Define interfaces for all API responses

## Callback Parameter Naming

- Short placeholders in simple inline callbacks: `v` = value, `err` = error
- Full descriptive names for complex logic or multi-line callbacks

```typescript
{/* Short */}
<CustomInput value={state.name} onChange={(v, err) => setState({ name: v, nameError: err })} />

{/* Descriptive for complex logic */}
<button onClick={() => handleSubmit()}>Submit</button>
```

## Toast Notifications

```typescript
import useCustomToast from "@/hooks/useCustomToast";

const { showSuccessToast, showErrorToast } = useCustomToast();
showSuccessToast("Item saved");
showErrorToast("Failed to save");
```
