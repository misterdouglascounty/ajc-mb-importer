# Aadam Jacobs Collection – MusicBrainz Importer

**Beta v0.2.1** | This is an unoffocial userscript to import recordings from the Aadam Jacobs Colloection on Archive.org to MusicBrainz, using the metadata and audio tags from Archive.org to prepare a release draft which can be reviewed before submitting to MusicBrainz.

The function of this userscript is largely based on the official MusicBrainz userscript to import releases from Bandcamp. A section is created on the Archive.org page below the audio player that allows the user to press a button so search is a MusicBrainz release already exists that links to the Archive.org page, and to add the release to MusicBrainz. When you click on the button to submit, the section will expand to review the metadata parsing before submitting to MusicBrainz. Once the data has been reviewed, you can click a button to submit to MusicBrainz, which will take you to the standard MusicBrainz release submission form, and the form will be completely filled out. You will need to search for the artist on the MB form, and look to see if there is already a release group for the live performance.

If venue informatoin is brought in from metadata to the expanded form incorrectly, upon fixing it you can choose to save the corrected venue information so that you do not have to input it over and over again. These persistent changes are saved in an importable/exportable dictionary.

At the bottom of the form, just above the button to submit to MusicBrainz, there is also an option to copy the AJC release number to your clipboard. This can be used for adding the release to the [Aadam Jacobs Collection Release Seires](https://musicbrainz.org/series/1d4cc25e-c941-4ef5-82e6-64601c96bce7).

## Development

After weeks of manually inputting Aadam Jacobs Collection performances into MusicBrainz, I discovered that there are userscripts to use metadata to automate some of the steps for importing releases. I am not a programmer, so this was developed with AI. 

This is a conservative script with a narrowly defined scope; requires manual control for all functions; requires no credentials, authentication tokens or API keys; it does not call upon any external JavaScript dependencies; there are no automatic database submissions; and no automatic calls to third-party infrastructure.

I have tested the userscript myself in Firefox and Chrome. Code review, bug reports and contributions are welcome. This project prioritizes metadata accuracy, conservative automation, transparency and responsible use of community infrastructure.

## Install

1. Install [Violentmonkey](https://violentmonkey.github.io/) in a compatible browser, or the userscript browswer plugin of your choice.
2. Create a new userscript and replace its entire template with the contents of `ajc_importer.user.js`. Save & Close.
3. Open or refresh an Aadam Jacobs Collection recording on Archive.org.
4. If updating, replace the existing script rather than installing a second copy. Export your correction dictionary before reinstalling; normal in-place upgrades retain the same storage identity.

## Workflow

- Click **Check MusicBrainz** to look for existing releases linked to the Archive item URL. A negative result is not proof that the release does not exist; use the artist/date search and review MusicBrainz's suggestions before creating a release.
- Expand **Import to MusicBrainz**. Inspect the performance details, track titles and durations, release details and original description. Red notes identify conflicts or critical missing data, amber notes flag ambiguity, and grey notes are informational. Required acknowledgements remain independent of the display color.
- Optionally remember a venue or location correction. The checkbox is unchecked by default; corrections are stored only when explicitly requested and opening the draft. Saved corrections are applied visibly to matching source metadata on subsequent visits.
- Click **Open in MB editor**. Verify the artist identity, release group, tracklist, release status, dates, URLs and other details in MusicBrainz. Submit only after reviewing the edit. Add the AJC series relationship manually where applicable.

The proposed defaults are Album + Live, Bootleg (verify authorization), English/Latin, Worldwide, Digital Media and no label. The release date comes from the Archive publicdate when present; the performance date is used in the proposed title. Do not treat these defaults as authoritative for every recording. Unnumbered items may have no series number.

## Venue correction dictionary

The settings gear opens a searchable local dictionary with edit, delete, JSON export and import. Keys use the original venue, city, state/province and country together, with conservative normalization. No fuzzy matching. Do not save corrections that apply only to a particular concert or historical period. Local entries win on import conflicts. Refresh the item after editing rules in settings.

`venue-corrections.json` is a standalone, empty starter dictionary intended for future community contributions. Import it manually through the settings panel; the script does not download it or overwrite local entries automatically. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Requests, permissions and data handling

- Runs on Archive item pages; checks metadata for AJC membership before displaying the importer.
- Reads Archive metadata using a same-origin request. Requests the official MusicBrainz read-only URL relationship endpoint on demand (also automatically when first expanding the panel). Uses a 20-second timeout and at most one retry on eligible temporary failures. No bulk scanning or background polling. No alternative mirror is configured.
- Uses Violentmonkey storage for the local correction dictionary and clipboard access for the recording number. No telemetry, external libraries, or remote dictionary downloads. The script opens a form POST to the official MusicBrainz release editor only when requested; the editor remains responsible for actual database submission.
- The project is not affiliated with Internet Archive, MetaBrainz or the Aadam Jacobs Collection. Respect source rights, MusicBrainz editing guidelines and API usage policies.

## Tests and limitations

Run with Node.js (no dependencies):

```sh
node --check ajc_importer.user.js
node test-corrections.cjs
node test-warnings.cjs
```

Development regression testing also covered 69 Archive metadata fixtures (930 tracks) and a mocked Chromium UI. Raw Archive fixtures and their derived reports are deliberately not distributed in this beta package. The original importer and saving a correction have been exercised by the developer in Firefox; this warning-color revision has been tested offline, not against a live MusicBrainz submission. Archive markup may vary. Parser warnings are deliberately conservative; manual verification is essential.

## Roadmap

Investigate an optional MusicBrainz lookup mirror only with the operator's permission and verified endpoint behavior. Maintain a separately downloadable venue correction dictionary.

Right now I have limited development for the Aadam Jacobs Collection, as the metadata is fairly easy to parse. I would like to eventually expand it for use on any Live Music Archive recording.

## License

This project is released under the [MIT License](LICENSE).

## Changes in v0.2.1

Three labelled warning severities; no change to parser decisions or acknowledgement requirements. Earlier v0.2.0 added local correction memory, import/export and annotation clearing, plus minor form encapsulation improvements.
