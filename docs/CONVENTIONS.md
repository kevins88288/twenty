# Conventions

## Code Style

### Formatting
- **Prettier:** 2-space indent, single quotes, trailing commas, semicolons, 80-char width
- **ESLint:** No unused imports, consistent import ordering, prefer const
- **Lint fast:** Always use `npx nx lint:diff-with-main <project>` (only changed files vs main)

### Naming

| Thing | Convention | Example |
|-------|-----------|---------|
| Variables/functions | camelCase | `userAccountBalance`, `calculateTotal()` |
| Constants | SCREAMING_SNAKE_CASE | `API_ENDPOINTS`, `MAX_RETRIES` |
| Types/Classes | PascalCase | `UserService`, `ButtonProps` |
| Files/directories | kebab-case | `user-profile.component.tsx`, `firm.module.ts` |
| Component props | PascalCase + `Props` suffix | `UserCardProps` |
| TypeScript generics | Descriptive with T prefix | `TData`, `TResponse` (not `T`) |

**No abbreviations in variable names:**
```typescript
// Bad:  data.map((u) => u.name)
// Good: data.map((user) => user.name)
```

### Imports (order matters)
1. External libraries (`react`, `styled-components`)
2. Internal modules (`@/components/ui`, `@/services`)
3. Relative imports (`./types`)

### Exports
- **Named exports only** — no default exports, ever
- Use `index.ts` barrel exports for clean imports

## TypeScript Rules

- **No `any` type** — strict mode, noImplicitAny
- **`type` over `interface`** — except when extending third-party interfaces
- **String literal unions over enums** — except GraphQL enums
- **Leverage inference** — don't annotate when TypeScript already knows
- **Discriminated unions** for type narrowing
- **Utility types:** Use `isDefined()`, `isNonEmptyString()`, `isNonEmptyArray()` from `twenty-shared`

```typescript
// Use existing helpers, not manual checks
import { isDefined } from 'twenty-shared/utils';
const validItems = items.filter(isDefined);  // Not: items.filter(item => item !== undefined)
```

## React Patterns

- **Functional components only** — no class components
- **Event handlers over useEffect** for state updates
- **Props down, events up** — unidirectional data flow
- **Composition over inheritance**
- **Destructure props** in function signature
- Components under 300 lines, services under 500 lines

### State Management
- **Recoil** for global state: atoms, selectors, atom families
- **useState/useReducer** for component-local state
- **Apollo Client** manages GraphQL cache
- Functional updates: `setState(prev => prev + 1)`

### Styling
- **Emotion** with styled-components pattern
- Styled components prefixed with `Styled` (e.g., `StyledContainer`)

## Comments

```typescript
// Use short-form comments (//) — NOT JSDoc blocks
// Explain WHY (business logic), not WHAT
// Multi-line comments use multiple // lines, not /** */

// Calendar events show standard fields first to match legacy UI behavior
const standardFields = standardFieldOrder.map(...)

// Bad: Get all inline fields dynamically (obvious from code)
// Bad: /** JSDoc block style */
```

## Backend Patterns (NestJS)

### Module Structure
```
modules/my-feature/
├── standard-objects/
│   └── my-feature.workspace-entity.ts   # Entity definition
├── my-feature.module.ts                  # NestJS module
└── (optional services, resolvers, etc.)
```

### Workspace Entity Pattern
Follow `company.workspace-entity.ts` as reference:
- Extend appropriate base class with decorators
- Include boilerplate relations: Favorites, Attachments, TaskTargets, NoteTargets, TimelineActivities
- Include system fields: position, createdBy, searchVector
- Register in shared files (see `docs/ARCHITECTURE.md` entity registration table)

### Migrations
- **Always generate** a migration when changing `*.entity.ts` files
- **Use TypeORM generate:** `npx nx run twenty-server:typeorm migration:generate src/database/typeorm/core/migrations/common/[name] -d src/database/typeorm/core/core.datasource.ts`
- Names must be **kebab-case** (e.g., `add-firm-entity`)
- Include both `up` and `down` logic
- **Never delete or rewrite** committed migrations
- Let TypeORM infer changes from entities — only manually adjust for data backfills

### Metadata Sync
After creating/modifying workspace entities:
```bash
npx nx run twenty-server:command workspace:sync-metadata -f
```

## Testing

### Strategy
- **Test behavior, not implementation** — user perspective
- **Test pyramid:** 70% unit, 20% integration, 10% E2E
- **AAA pattern:** Arrange, Act, Assert
- **Descriptive names:** "should [behavior] when [condition]"

### Running Tests
```bash
# Single file (preferred — fast)
npx jest path/to/test.test.ts --config=packages/PROJECT/jest.config.mjs

# Full suite (slow)
npx nx test twenty-front
npx nx test twenty-server

# Integration with DB
npx nx run twenty-server:test:integration:with-db-reset
```

### Querying in React Tests
Priority: `data-testid` > accessible roles > text content > CSS selectors

### Mocking
- Use `jest.fn()` for service mocks
- Create test data factories for consistent test objects
- `jest.clearAllMocks()` in `beforeEach`

## Security

- CSV export: sanitize first, then format (`formatValueForCSV(sanitizeValueForCSVExport(input))`)
- Validate input at system boundaries
- Apply security before formatting, always

## Known Pitfalls

1. **Build order matters:** `twenty-shared` must build before `twenty-front` or `twenty-server`
2. **Metadata sync required:** After entity changes, run `workspace:sync-metadata -f` or changes won't appear in UI
3. **Port conflicts:** Backend on 3002, frontend on 3001. Port 3000 is taken by OpenVSCode Server
4. **GraphQL regen:** After schema changes, run `graphql:generate` or frontend types will be stale
5. **No Context7:** This fork doesn't use Context7 MCP tools — ignore any references to it in upstream docs
6. **Emotion not Styled Components:** Styling uses Emotion's `styled` — similar API but different package
