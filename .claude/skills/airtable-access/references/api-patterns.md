# Airtable REST API v0 — Read-Only Quick Reference

## Authentication

- Header: `Authorization: Bearer {PAT}`
- Content-Type: `application/json`

---

## Endpoints

### List Records

```
GET /v0/{baseId}/{tableId}
```

Query params:

| Param | Description |
|-------|-------------|
| `pageSize` | 1–100 (default 100, max 100) |
| `offset` | Pagination cursor from previous response |
| `fields[]` | Repeat for each field: `fields[]=VC+Name&fields[]=Priority` |
| `filterByFormula` | Server-side filter expression |
| `sort[0][field]` + `sort[0][direction]` | Sort by field, `asc` or `desc` |
| `view` | Restrict results to a specific view |

### Get Single Record

```
GET /v0/{baseId}/{tableId}/{recordId}
```

### Get Table Schema

```
GET /v0/meta/bases/{baseId}/tables
```

---

## Response Shape

```json
{
  "records": [
    {
      "id": "recXXXXXXXXXXXXXX",
      "createdTime": "2024-01-15T10:30:00.000Z",
      "fields": {
        "VC Name": "Example Capital",
        "Priority": "1 - FinTech no CEX",
        "Investment Focus": ["DeFi", "Infrastructure"]
      }
    }
  ],
  "offset": "itrXXXXXXXX/recXXXXXXXX"
}
```

- `offset` is present only when more pages exist
- Empty fields are omitted from the response (not `null`)

---

## Formula Patterns

### Search by name (case-insensitive fuzzy)

```
SEARCH(LOWER("query"), LOWER({VC Name}))
```

### Exact match

```
{Priority} = "1 - FinTech no CEX"
```

### Batch fetch by record IDs

```
OR(RECORD_ID()="rec1", RECORD_ID()="rec2", ...)
```

### Linked record lookup (contacts for a VC)

```
FIND("recXXXXX", ARRAYJOIN({VC}))
```

### Compound filters

```
AND({Priority}="Priority", {Can Lead}=TRUE())
```

### Email exact match (case-insensitive)

```
LOWER({Email Address}) = LOWER("user@example.com")
```

---

## Important Notes

### URL Encoding

- Field names with spaces: `VC+Name` or `VC%20Name`
- Multiple fields: repeat `fields[]=` param — do NOT use comma-separated values
- Formula values with quotes: escape as `\"` inside the formula string

### Rate Limits

- 5 requests per second per base
- HTTP 429 response when exceeded
- Retry with exponential backoff: 1s, 2s, 4s (max 3 retries)
- `Retry-After` header may be present on 429 responses

### Pagination

- Always loop on `offset` until it is absent from the response
- Max `pageSize` is 100
- Records may span many pages for large tables

### Read-Only Safety

- Only GET requests — never POST, PATCH, PUT, or DELETE
- Token grants read+write access but this skill restricts all calls to read-only
