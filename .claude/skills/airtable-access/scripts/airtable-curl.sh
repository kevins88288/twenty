#!/usr/bin/env bash
# Lightweight curl wrapper for Airtable read queries.
# Usage: airtable-curl.sh <vc|contacts> [query-params]
#
# Examples:
#   bash airtable-curl.sh vc 'pageSize=1'
#   bash airtable-curl.sh vc 'filterByFormula=SEARCH(LOWER("halo"),LOWER({VC Name}))&pageSize=5'
#   bash airtable-curl.sh contacts 'pageSize=5&fields[]=Name&fields[]=Email+Address'

set -euo pipefail

TOKEN=$(grep 'AIRTABLE_PAT=' ~/.secrets/airtable.env | head -1 | cut -d= -f2-)
BASE_ID="appN2OZGcghZ0PshA"

case "${1:-}" in
  vc|list)    TABLE_ID="tblx5JzKBnd44dX4R" ;;
  contacts)   TABLE_ID="tblLtUd1Yppi6HjgM" ;;
  schema)
    curl -s "https://api.airtable.com/v0/meta/bases/${BASE_ID}/tables" \
      -H "Authorization: Bearer ${TOKEN}" \
      -H "Content-Type: application/json"
    exit 0
    ;;
  *)
    echo "Usage: $0 <vc|contacts|schema> [query-params]" >&2
    echo "  vc        — Query VC investors table" >&2
    echo "  contacts  — Query contacts table" >&2
    echo "  schema    — Fetch table schema metadata" >&2
    exit 1
    ;;
esac

PARAMS="${2:-pageSize=100}"

curl -s "https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}?${PARAMS}" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json"
