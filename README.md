# Aadam Jacobs Collection – MusicBrainz Importer

**[Install AJC Importer](https://raw.githubusercontent.com/misterdouglascounty/ajc-mb-importer/refs/heads/main/ajc_importer.user.js)**

**Beta v0.2.1** | This is an unofficial userscript to import recordings from the Aadam Jacobs Collection on Archive.org to MusicBrainz, using the metadata and audio tags from Archive.org to prepare a release draft which can be reviewed before submitting to MusicBrainz.

The function of this userscript is largely inspired by the community-developed userscript to import releases from Bandcamp, by murdos. A section is created on the Archive.org page below the audio player that allows the user to press a button to check if a MusicBrainz release already exists that links to the Archive.org page, and to add the release to MusicBrainz. When you click on the button to submit, the section will expand to review the metadata parsing before submitting to MusicBrainz. Once the data has been reviewed, you can click a button to submit to MusicBrainz, which will take you to the standard MusicBrainz release submission form, and the form will be pre-populated. You will need to search for the artist on the MB form, and look to see if there is already a release group for the live performance.

If venue information is brought in from metadata to the expanded form incorrectly, upon fixing it you can choose to save the corrected venue information so that you do not have to input it over and over again. These persistent changes are saved in a dictionary that can be imported and exported.

At the bottom of the form, just above the button to submit to MusicBrainz, there is also an option to copy the AJC release number to your clipboard. This can be used for adding the release to the [Aadam Jacobs Collection Release Series](https://musicbrainz.org/series/1d4cc25e-c941-4ef5-82e6-64601c96bce7).

![Collapsed Toolbar](screenshots/Screenshot1.png)

![Expanded 1](screenshots/Screenshot2.png)

![Expanded 2](screenshots/Screenshot3.png)

## Development

After weeks of manually inputting Aadam Jacobs Collection performances into MusicBrainz, I discovered that there are userscripts to use metadata to automate some of the steps for importing releases. I am not a programmer, so this was developed with AI. 

This is a conservative userscript with a narrowly defined scope. All database submissions require manual review and approval. The script requires no credentials, authentication tokens or API keys of its own, uses no external JavaScript dependencies, and collects no telemetry. Requests to MusicBrainz are limited to user-initiated duplicate checks, with no bulk scanning or background polling.

I have tested the userscript myself in Firefox and Chrome. Code review, bug reports and contributions are welcome. This project prioritizes metadata accuracy, conservative automation, transparency and responsible use of community infrastructure.

## Install

1. Install [Violentmonkey](https://violentmonkey.github.io/) in a compatible browser, or the userscript browswer extension of your choice (only tested on Violentmonkey for now).
2. Create a new userscript and replace its entire template with the contents of `ajc_importer.user.js`. Save & Close.
3. Open or refresh an Aadam Jacobs Collection recording on Archive.org.
4. If updating, replace the existing script rather than installing a second copy. Export your correction dictionary before reinstalling; normal in-place upgrades retain the same storage identity.

**Chrome users:** Open `chrome://extensions`, select Details for Violentmonkey, and enable **Allow User Scripts**. Make sure script execution is enabled within Violentmonkey, then refresh the Archive.org page.

Other userscript managers haven't been tested as of yet.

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

Development regression testing covered 69 real-world Archive metadata fixtures (930 tracks), synthetic edge cases and a mocked Chromium UI. Raw Archive fixtures and their derived reports are deliberately not distributed in this beta package.

Version 0.2.1 has been tested with Violentmonkey in both Firefox and Chrome, including 26 successful live MusicBrainz release submissions, existing release detection, and persistent venue corrections. The developer typically spends five minutes or less actively preparing and submitting each release.

The code has also undergone a separate AI-assisted audit using Claude Code.

Archive markup and metadata quality may vary. Parser warnings are deliberately conservative; manual verification is essential.

## Roadmap

Investigate an optional MusicBrainz lookup mirror only with the operator's permission and verified endpoint behavior. Maintain a separately downloadable venue correction dictionary.

Right now I have limited development to the Aadam Jacobs Collection, as the metadata is fairly easy to parse. I would like to eventually expand it for use on any Live Music Archive recording.

## License

This project is released under the [MIT License](LICENSE).

## Changes in v0.2.1

Three labelled warning severities; no change to parser decisions or acknowledgement requirements. Earlier v0.2.0 added local correction memory, import/export and annotation clearing, plus minor form encapsulation improvements.
