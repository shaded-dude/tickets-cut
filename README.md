# Ticket Cut

[Open Ticket Cut](https://tickets-cut.vercel.app/)
 · [Open Poster Studio](https://tickets-cut.vercel.app/studio.html)

Turn full-page movie ticket scans into cropped PNGs. Ticket Cut straightens the ticket, preserves the white paper, and can make the area around it transparent.

## Using the app

1. Choose JPEG or PNG scans, or drop a folder into the page. Use one ticket per scan.
2. Review any uncertain edges or possible duplicates. Adjust the crop or rotate the ticket if needed.
3. Enter a movie title. To apply one title to several unnamed tickets, check them and choose **Name selected**. Preview the filenames before confirming.
4. Optionally choose **Auto-relocate text** to preview corrected print on a ticket, or check several scans and choose **Style selected**.
5. Save a PNG, ZIP, or HTML gallery. Folder imports prepare a ZIP automatically after review.

## Poster Studio

Paste a ticket image with **Ctrl+V** or **⌘V**, drop images onto the editor, or choose **Add tickets**. Poster Studio uses Ticket Cut’s cropper and local text reader on full pages and cropped tickets. A clear movie match fills in the title and artwork. Use **Review scan** to compare the original and crop, check the printed details or read the image again. If a title is ambiguous, **Change film** lets you choose the release and match other scans with the same printed title and year. Screen and seat details stay off the design.

Poster Studio automatically picks a TMDB movie logo for each matched film, preferring English when available. Choose **Change logo** beside the film title, preview another option and select **Use logo**. Choose **Auto logo** to return to the automatic pick. **Text** and **Hidden** title styles stay as you set them. Manual choices carry over to saved galleries and exports.

You can also check tickets in the scanner and click **Poster Studio ↗** to send those crops to a new tab. With nothing checked, it takes the whole batch. Use **Add tickets** to reopen a saved poster gallery. Your first import replaces the sample card.

1. Open **Artwork Browser** to choose a poster, logo or backdrop. Select an image to preview it with your ticket. **View image** shows the artwork by itself. Confirm with **Use poster**, **Use logo** or **Use backdrop**. You can apply the choice to every ticket with the same movie ID. Choosing a backdrop switches to Cinema. Each artwork type keeps its own selection.
2. Choose **Split**, **Cinema** or **Stub**. Drag the scan, title, date or artwork in the preview. Adjust the format, lettering, caption, date, ticket angle and size. Open **Artwork & color** to adjust the image and colors. Only the original scan shows its printed screen and seat.
3. Choose **Apply design to all** to share the layout and styling while keeping each film, date and caption. **Save PNG** renders the current design at 2400 pixels wide. **ZIP** renders the batch. **Save gallery** creates an HTML gallery with the editable settings and original ticket images.

### Artwork sources

Poster Studio works online without a personal API key. Filter by source or language, or sort by the resolution of the images the editor receives. The browser checks availability and filters out visually similar copies. Choices vary by movie.

- **TMDB** supplies posters, logos and backdrops through the live gallery. A daily index adds current and earlier poster and backdrop paths. **Enable MetaHub** adds optional logos and backgrounds for the batch. Missing logos fall back to the title.
- **Search Wikimedia** checks Wikidata for matching film IDs, follows links to English and Thai Wikipedia, and looks for additional files on Wikimedia Commons. Check the thumbnails before applying a title search result. Under Posters, **Find more editions** checks up to twelve additional Wikipedia editions for a linked movie. Language tags refer to the article. Use the file links to review credits and usage terms.
- **More sources & imports** links to Fanart.tv, The Poster Database, MediUX, MoviePosterDB and TheTVDB. Bring artwork from these sites into the active tab by pasting or dropping images or choosing **Add images**. You can also paste several TMDB image addresses at once. Files can be PNG, JPEG or WebP, up to 12 MB each.

The scanner passes crops directly between browser tabs. TMDB receives image paths. Enabling MetaHub shares public IMDb movie IDs. A Wikimedia search sends the displayed movie query and requests related public pages and images. Ticket scans stay on your device. Saved galleries contain your scans and any selected images you uploaded. They retrieve selected online artwork when opened.

### Automatic TMDB galleries

Open **Artwork Browser** for a matched movie. The website loads the public TMDB gallery one language group at a time. Try [Spider-Man: Brand New Day](https://tickets-cut.vercel.app/studio.html#tmdb=969681). You can also use **Change film** to search by title or TMDB movie URL. No app, extension or API key is required.

Choose **Posters**, **Logos** or **Backdrops**. Filter by language, preview an image and choose **Use poster**, **Use logo** or **Use backdrop**. You can use the results while more load, pause and resume, or refresh a finished gallery. Closing the browser stops further requests. Reopening it reuses results for this session. If a group is unavailable, you can retry and keep using the images already found.

The gallery lookup receives the numeric TMDB movie ID, artwork type and language. Vercel uses the site's own [gallery function](api/gallery.mjs). GitHub Pages uses a [hosted gallery lookup](https://ticket-cut-gallery.bangpun2010.chatgpt.site). Both return public image paths, sizes and language information. Neither receives ticket images or text. Images load from TMDB as you browse. Availability depends on the public gallery and TMDB access limits. Indexed images remain usable if the live lookup is unavailable.

The legacy Windows and browser extension sources are preserved under the [archive/windows-final tag](https://github.com/shaded-dude/tickets-cut/tree/archive/windows-final).

## Quick gallery from the scanner

Leave **Use ticket details** on, enable **Online title lookup**, then choose **Save gallery**. Ticket Cut pairs each matched film with its TMDB poster. If two movies share a name, use **Change** and select the TMDB result with the right release year before saving. To include a selection, check those tickets and choose **Gallery**.

Choose **Use logos** to include MetaHub artwork or **Posters only** to request just the TMDB posters. No API token is required. Open the saved HTML file with an internet connection. Tickets remain visible when artwork is unavailable. Galleries saved with online lookup off contain tickets only.

Choose **Tickets only** to hide the posters, or open a card to see the ticket at full size. **Save ticket PNG** downloads just the ticket. The gallery file contains your scans, so share it only with people who should see them.

## Correcting and styling the print

A small built-in model locates printed fields on supported cinema tickets and helps the OCR reader recheck uncertain text. Reading a ticket for a filename leaves its picture unchanged.

**Auto-relocate text** shows the original beside a proposed layout. Check the movie, theatre, seat, date and showtime under **Ticket text**. The editor can also combine a supported print that runs across two adjoining stubs. If it cannot locate the labels, it skips the scan.

Use **Text styling** to adjust all values or just one field. Choose a font, weight, size, spacing, color, alignment and position, or turn on thermal print. Auto-fit and label locking start on. Clear labels retain their original pixels, and covered ones are redrawn in place. Turning off auto-fit can allow overlaps.

**Save as…** stores formatting presets in this browser, without scans or ticket values. **Style selected** shares formatting while each ticket keeps its own text. Review the selection with **Prev** and **Next**. Only **Apply** changes the images. Use **Restore original text** to undo a ticket’s changes. Adjusting its crop or rotation also resets placement.

Keep the original scan for reference. OCR can make mistakes, and damaged or overlapping QR codes may remain unreadable.

## Privacy and offline use

Cropping and text recognition run in your browser. Your scans stay on your device. Leave **Online title lookup** off to enter titles manually. You can also download [index.html](https://github.com/shaded-dude/tickets-cut/raw/refs/heads/main/index.html) and open it in a modern browser without a local server.

### Search TMDB

Turn on **Online title lookup**. Ticket Cut checks saved choices, then searches its online TMDB index as it reads each ticket. It compares release years to the ticket date and uses clear matches in filenames. You can also type part of a movie's English or original title to see suggestions right in the editor. No TMDB account or API token is needed.

The browser fetches numbered groups of titles from GitHub Pages and ranks them on your device. If a printed title is uncertain, Ticket Cut sends the title text to Wikidata as a backup. Typing in the editor checks the TMDB index. Select **Wikidata** to send a typed search there.

### Data updates

The [GitHub Pages workflow](https://github.com/shaded-dude/ticket-cut/actions) builds the index on pushes and is scheduled to refresh it daily. It joins [TMDB daily movie exports](https://developer.themoviedb.org/docs/daily-id-exports) with TMDB metadata from [alanvourch/tmdb-movies-daily-updates](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). Ticket Cut selects titles, release years, poster paths and IMDb IDs, computes ranking weights and groups entries for search. Source downloads stay on the build runner. A failed refresh leaves the last successful site available. Coverage of translated and alternate titles may differ from live TMDB search.

### Building the pages

Run `python3 design/build.py` from the repository root to assemble both HTML pages in `site/`. The scanner's bundled viewer and the designer use the same `design/renderer.js` and `design/gallery.html`. Run `python3 build_index.py` to build the lookup files in `site/lookup/v1/`, followed by `python3 design/editions.py` for the poster and backdrop indexes.

Additional poster paths come from previous versions of the daily dataset and [Asaniczka’s Full TMDB Movies Dataset](https://www.kaggle.com/datasets/asaniczka/tmdb-movies-dataset-2023-930k-movies), available under the [Open Data Commons Attribution License](https://opendatacommons.org/licenses/by/1-0/). The index stores movie IDs and TMDB image paths. Poster images load online.

### Deploying on Vercel

Import the repository root in Vercel and use the **Other** preset. The included [configuration](vercel.json) runs `python3 design/build.py`, serves the two HTML files from `site/`, and runs `api/gallery.mjs` on Node.js. No install step or environment variable is required. Both sites read the daily movie index from GitHub Pages, so keep the Pages workflow in the [index repository](https://github.com/shaded-dude/ticket-cut) enabled.

Run `node --test tests/gallery.test.mjs` to check the function with simulated responses. After deployment, open `/studio.html#tmdb=969681` to try the artwork browser with a sample ticket. The public gallery is fetched one language at a time. The Vercel CDN can cache successful metadata requests for two hours.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB. The [TMDB logo](https://commons.wikimedia.org/wiki/File:Tmdb.new.logo.svg) is included in the app's credits.

Text recognition uses [Tesseract.js-core](https://github.com/naptha/tesseract.js-core), [Tesseract OCR](https://github.com/tesseract-ocr/tesseract), and English trained data. The bundled OCR license is included in `index.html`.
