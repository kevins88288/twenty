# Airtable Investor Database — Schema Reference

This document defines the complete field schema for the investor Airtable base. Use this reference to construct API calls without performing discovery requests.

---

## Base Configuration

| Property | Value |
|---|---|
| Base ID | `appN2OZGcghZ0PshA` |
| API Base | `https://api.airtable.com/v0` |

All requests follow the pattern: `GET https://api.airtable.com/v0/{baseId}/{tableId}`

---

## VC Table

**Table ID:** `tblx5JzKBnd44dX4R`

| Field Name | Field ID | Type |
|---|---|---|
| VC Name | `fldgtlulbxOn3lS5Z` | singleLineText |
| Outcome R1 | `fldU13mdakSrBfslg` | singleSelect |
| Outcome R2-OD | `fldONfqQNiZST5Xci` | singleSelect |
| Outcome R3-2MS | `fldGVSDr4ahTDMoDR` | singleSelect |
| Priority | `fldpwvbuOidVuuIto` | singleSelect |
| OD Warm Intro Priority | `fld6nLqYPwFxBiEtO` | singleSelect |
| Can Lead | `fldNQFJHpGOv3BIgT` | checkbox |
| Ticket Size | `fldhkmybOeAwbaayn` | singleLineText |
| Investment Focus | `fldPHtBsWWcFFSVvx` | multipleSelects |
| Stage Focus | `fldW7fWbbzMEHj5fm` | multipleSelects |
| Region | `fld8M2JDXYRQ5VXi2` | multipleSelects |
| Notes | `fld7ADWWqhR5OQdLu` | multilineText |
| Contact Name | `fldNCVEN5mFTU1a2e` | multilineText |
| Contact Email | `fldCvmkJD83xIwUU4` | email |

---

## Contacts Table

**Table ID:** `tblLtUd1Yppi6HjgM`

| Field Name | Field ID | Type |
|---|---|---|
| Name | `fldznml8OEWt2lrnp` | singleLineText |
| Email Address | `fld19GF3lsA97rIpD` | email |
| TG | `fldEm2BCANwWqrwlj` | singleLineText |
| Role | `fld3UXa5Ci5G56sd2` | multipleSelects |
| VC | `fldkFEz2575ucMTjs` | linkedRecord |
| Notes | `fldOUUd1AWPIwTFek` | multilineText |
| Linkedin Link | `fldiWk9VB2cmkqX70` | url |

---

## Valid Select Values

Use these exact string values when filtering or writing to singleSelect / multipleSelects fields.

### Outcome R1 — `fldU13mdakSrBfslg`

- Not started
- Waiting for Warm Intro
- Reached out
- Meeting in Progress
- 2nd Meetings/IC
- Due Diligence
- On Ice
- Closed
- Rejected - Pre-M - No Comment
- Rejected - Pre-M No Crypto
- Rejected - Pre-M Not Fit (Geography/Thesis)
- Rejected - Post-M
- Rejected - Post/Pre- Too Early
- Reached Out - Second Time
- Responded - No Followup
- Needs Response

### Outcome R2-OD — `fldONfqQNiZST5Xci`

- Newsletter Sent
- Waiting for Warm Intro
- Warm Introed - Waiting Meeting
- Reached out
- At Preview Day
- Joining for Demo Day
- Request for Meeting
- Meeting in Progress
- 1st Meeting Done/Feedback
- Went Silent
- 2nd Meetings+
- Want Lead
- Due Diligence/IC
- Closed
- On Ice
- Rejected - Pre-M - No Comment
- Rejected - Pre-M No Crypto
- Rejected - Pre-M Not Fit (Geography/Thesis)
- Rejected - Post-M
- Rejected - Post/Pre- Too Early
- Rejected - Too high Valuation
- Reached Out - Second Time
- Responded - No Followup
- Not started
- Avoid
- Rejected - Competitor

### Outcome R3-2MS — `fldGVSDr4ahTDMoDR`

- Not started
- Waiting for Warm Intro
- Reached out
- Meeting in Progress
- 2nd Meetings+
- Due Diligence/IC
- Want Lead
- On Ice
- Closed
- Rejected - Pre-M
- Rejected - Post-M
- Rejected - Too Early
- Needs Response
- Went Silent
- Newsletter Sent
- Avoid

### Priority — `fldpwvbuOidVuuIto`

- Angel
- Kevin Contacted Already
- Avoid
- 1 - FinTech no CEX
- 2 - Web3 no CEX
- 3 - Exited CEX
- 4 - General VC
- Family Office
- Priority
- 5 - CEX Investment

### OD Warm Intro Priority — `fld6nLqYPwFxBiEtO`

- Priority 1
- Priority 2 - Orange Dao Investor List
- Priority 2
- Priority 3
- Avoid
- Previously Rejected
