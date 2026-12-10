# Contributing

## Metadata corrections

Propose corrections to `venue-corrections.json` separately from the application code. Prefer a pull request that adds only the necessary entries. A correction is a mapping from an exact original location tuple to the verified corrected tuple. Preserve the four original string values; use the four corrected string values. The schema is:

```json
{
  "schemaVersion": 1,
  "entries": []
}
```

Each entry contains `original` and `corrected` objects, each with `venue`, `city`, `state`, and `country` strings, plus optional `sourceItem` (Archive identifier) and `createdAt` (ISO timestamp). Explain the evidence for a change in the pull request, ideally with a source URL. Do not propose speculative, fuzzy, date-specific or one-off corrections as general rules. Do not submit personal information or complete Archive metadata dumps. Existing conflicting entries should be discussed rather than overwritten silently.

## Bug reports

Include the Archive item URL, script version, browser and userscript manager, expected/actual behavior, and relevant warning messages. Redact private information. Do not create duplicate or dummy MusicBrainz releases for testing.

## Code changes

Keep the importer human-reviewed. Preserve source warnings, review requirements and explicit user consent to save corrections. Run the Node tests listed in the README. Use synthetic or appropriately licensed fixtures rather than republishing complete metadata dumps. New network providers require explicit operator approval where requested and must not send automatic edits.
