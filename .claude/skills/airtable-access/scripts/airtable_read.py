#!/usr/bin/env python3
"""
airtable_read.py — Read-only Airtable CLI client.

Usage:
  python3 airtable_read.py list [--fields "F1,F2"] [--filter FORMULA] [--max N] [--table vc|contacts]
  python3 airtable_read.py search QUERY
  python3 airtable_read.py get RECORD_ID
  python3 airtable_read.py contacts VC_RECORD_ID
  python3 airtable_read.py search-contacts QUERY
  python3 airtable_read.py schema

Output: JSON to stdout. Diagnostics to stderr.
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

BASE_ID = "appN2OZGcghZ0PshA"
VC_TABLE_ID = "tblx5JzKBnd44dX4R"
CONTACTS_TABLE_ID = "tblLtUd1Yppi6HjgM"
API_BASE = "https://api.airtable.com/v0"
TOKEN_PATH = os.path.expanduser("~/.secrets/airtable.env")

# Module-level token cache
_token: str | None = None


# ---------------------------------------------------------------------------
# Token loading
# ---------------------------------------------------------------------------


def load_token() -> str:
    global _token
    if _token is not None:
        return _token

    token_file = TOKEN_PATH
    if not os.path.exists(token_file):
        raise FileNotFoundError(
            f"Airtable token file not found: {token_file}\n"
            "Create it with a line: AIRTABLE_PAT=pat..."
        )

    with open(token_file, "r") as f:
        for line in f:
            line = line.strip()
            if line.startswith("AIRTABLE_PAT="):
                value = line[len("AIRTABLE_PAT="):]
                if not value:
                    raise ValueError(
                        f"AIRTABLE_PAT is empty in {token_file}"
                    )
                _token = value
                return _token

    raise KeyError(
        f"AIRTABLE_PAT key not found in {token_file}\n"
        "Add a line: AIRTABLE_PAT=pat..."
    )


# ---------------------------------------------------------------------------
# HTTP / API helpers
# ---------------------------------------------------------------------------


def api_request(path: str) -> dict:
    """
    Make a GET request to the Airtable API.
    Retries on HTTP 429 with exponential backoff.
    Returns parsed JSON response.
    """
    token = load_token()

    url = path if path.startswith("http") else f"{API_BASE}{path}"

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }

    backoff_seconds = [1, 2, 4]
    last_error: Exception | None = None

    for attempt in range(3):
        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                body = response.read()
                return json.loads(body)

        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = backoff_seconds[attempt]
                print(
                    f"Rate limited (429). Retrying in {wait}s "
                    f"(attempt {attempt + 1}/3)...",
                    file=sys.stderr,
                )
                time.sleep(wait)
                last_error = e
                continue
            else:
                # Read error body for context
                try:
                    error_body = e.read().decode("utf-8", errors="replace")
                except Exception:
                    error_body = "(could not read error body)"
                raise RuntimeError(
                    f"Airtable API error {e.code} for {url}: {error_body}"
                ) from e

        except urllib.error.URLError as e:
            wait = backoff_seconds[attempt]
            print(
                f"Network error: {e.reason}. Retrying in {wait}s "
                f"(attempt {attempt + 1}/3)...",
                file=sys.stderr,
            )
            time.sleep(wait)
            last_error = e
            continue

    raise RuntimeError(
        f"Request to {url} failed after 3 attempts. Last error: {last_error}"
    )


# ---------------------------------------------------------------------------
# Record listing with pagination
# ---------------------------------------------------------------------------


def list_records(
    table: str = "vc",
    fields: list[str] | None = None,
    filter_formula: str | None = None,
    max_records: int | None = None,
) -> list[dict]:
    """
    Retrieve records from the specified table with optional field filtering,
    formula filtering, and max record limiting. Handles pagination automatically.
    """
    table_id = VC_TABLE_ID if table == "vc" else CONTACTS_TABLE_ID

    all_records: list[dict] = []
    offset: str | None = None

    while True:
        # Build query params manually to handle repeated fields[] keys correctly
        params: list[tuple[str, str]] = [("pageSize", "100")]

        if fields:
            for field in fields:
                params.append(("fields[]", field))

        if filter_formula:
            params.append(("filterByFormula", filter_formula))

        if offset:
            params.append(("offset", offset))

        query_string = urllib.parse.urlencode(params)
        path = f"/{BASE_ID}/{table_id}?{query_string}"

        data = api_request(path)

        records = data.get("records", [])
        all_records.extend(records)

        # Respect max_records cap
        if max_records is not None and len(all_records) >= max_records:
            all_records = all_records[:max_records]
            break

        offset = data.get("offset")
        if not offset:
            break

    return all_records


# ---------------------------------------------------------------------------
# Search / lookup functions
# ---------------------------------------------------------------------------


def _escape_formula_string(value: str) -> str:
    # Escape double quotes inside Airtable formula string literals
    return value.replace('"', '\\"')


def search_vcs(query: str) -> list[dict]:
    """
    Search VC records by name using a case-insensitive SEARCH formula.
    """
    escaped = _escape_formula_string(query)
    formula = f'SEARCH(LOWER("{escaped}"), LOWER({{VC Name}}))'
    return list_records(table="vc", filter_formula=formula, max_records=20)


def get_record(record_id: str) -> dict:
    """
    Fetch a single VC record by its Airtable record ID.
    """
    path = f"/{BASE_ID}/{VC_TABLE_ID}/{record_id}"
    return api_request(path)


def get_contacts_for_vc(vc_record_id: str) -> list[dict]:
    """
    Return all contact records linked to a given VC record ID.
    """
    escaped = _escape_formula_string(vc_record_id)
    formula = f'FIND("{escaped}", ARRAYJOIN({{VC}}))'
    return list_records(table="contacts", filter_formula=formula)


def search_contacts(query: str) -> list[dict]:
    """
    Search contacts: first tries exact email match, then fuzzy name search.
    """
    escaped = _escape_formula_string(query)

    # Exact email match first
    email_formula = f'LOWER({{Email Address}}) = LOWER("{escaped}")'
    results = list_records(table="contacts", filter_formula=email_formula)

    if results:
        return results

    # Fallback: fuzzy name search
    name_formula = f'SEARCH(LOWER("{escaped}"), LOWER({{Name}}))'
    return list_records(table="contacts", filter_formula=name_formula)


def get_schema() -> dict:
    """
    Return the full schema for the configured Airtable base.
    """
    path = f"https://api.airtable.com/v0/meta/bases/{BASE_ID}/tables"
    return api_request(path)


# ---------------------------------------------------------------------------
# CLI entry point
# ---------------------------------------------------------------------------


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Read-only Airtable CLI client. Outputs JSON to stdout.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )

    subparsers = parser.add_subparsers(dest="command", required=True)

    # list
    list_parser = subparsers.add_parser(
        "list",
        help="List records from a table",
    )
    list_parser.add_argument(
        "--fields",
        metavar="F1,F2,...",
        help="Comma-separated list of field names to include",
    )
    list_parser.add_argument(
        "--filter",
        dest="filter_formula",
        metavar="FORMULA",
        help="Airtable filterByFormula expression",
    )
    list_parser.add_argument(
        "--max",
        dest="max_records",
        type=int,
        metavar="N",
        help="Maximum number of records to return",
    )
    list_parser.add_argument(
        "--table",
        choices=["vc", "contacts"],
        default="vc",
        help="Which table to query (default: vc)",
    )

    # search
    search_parser = subparsers.add_parser(
        "search",
        help="Search VC records by name",
    )
    search_parser.add_argument("query", help="Search query string")

    # get
    get_parser = subparsers.add_parser(
        "get",
        help="Fetch a single VC record by ID",
    )
    get_parser.add_argument("record_id", help="Airtable record ID (recXXX)")

    # contacts
    contacts_parser = subparsers.add_parser(
        "contacts",
        help="Get all contacts linked to a VC record",
    )
    contacts_parser.add_argument(
        "vc_record_id", help="VC record ID to look up contacts for"
    )

    # search-contacts
    search_contacts_parser = subparsers.add_parser(
        "search-contacts",
        help="Search contacts by email (exact) or name (fuzzy)",
    )
    search_contacts_parser.add_argument("query", help="Email address or name to search")

    # schema
    subparsers.add_parser(
        "schema",
        help="Fetch the full table schema for the base",
    )

    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()

    try:
        result: dict | list[dict]

        if args.command == "list":
            fields: list[str] | None = None
            if args.fields:
                fields = [f.strip() for f in args.fields.split(",") if f.strip()]

            result = list_records(
                table=args.table,
                fields=fields,
                filter_formula=args.filter_formula,
                max_records=args.max_records,
            )

        elif args.command == "search":
            result = search_vcs(args.query)

        elif args.command == "get":
            result = get_record(args.record_id)

        elif args.command == "contacts":
            result = get_contacts_for_vc(args.vc_record_id)

        elif args.command == "search-contacts":
            result = search_contacts(args.query)

        elif args.command == "schema":
            result = get_schema()

        else:
            print(f"Unknown command: {args.command}", file=sys.stderr)
            sys.exit(1)

        print(json.dumps(result, indent=2))

    except KeyboardInterrupt:
        print("\nInterrupted.", file=sys.stderr)
        sys.exit(130)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
