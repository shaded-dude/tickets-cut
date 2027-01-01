# Ticket Cut

[Open Ticket Cut](https://shaded-dude.github.io/ticket-cut/)
 · [Open Poster Studio](https://shaded-dude.github.io/ticket-cut/studio.html)

Turn full-page movie ticket scans into cropped PNGs. Ticket Cut straightens the ticket, preserves the white paper, and can make the area around it transparent.

## Using the app

1. Choose JPEG or PNG scans, or drop a folder into the page. Use one ticket per scan.
2. Review any uncertain edges or possible duplicates. Adjust the crop or rotate the ticket if needed.
3. Enter a movie title. To apply one title to several unnamed tickets, check them and choose **Name selected**. Preview the filenames before confirming.
4. Optionally choose **Auto-relocate text** to preview corrected print on a ticket, or check several scans and choose **Style selected**.
5. Save a PNG, ZIP, or HTML gallery. Folder imports prepare a ZIP automatically after review.

## Poster Studio

Paste a ticket image with **Ctrl+V** or **⌘V**, drop images onto the editor, or choose **Add tickets**. Poster Studio uses Ticket Cut’s cropper and local text reader on full pages and cropped tickets. A clear movie match fills in the title and artwork. Use **Review scan** to compare the original and crop, check the printed details or read the image again. If a title is ambiguous, **Change film** lets you choose the release and match other scans with the same printed title and year. Screen and seat details stay off the design.

You can also check tickets in the scanner and click **Poster Studio ↗** to send those crops to a new tab. With nothing checked, it takes the whole batch. Use **Add tickets** to reopen a saved poster gallery. Your first import replaces the sample card.

1. Open **Artwork Browser** to choose a poster, logo or backdrop. Select an image to preview it with your ticket. **View image** shows the artwork by itself. Confirm with **Use poster**, **Use logo** or **Use backdrop**. You can apply the choice to every ticket with the same movie ID. Choosing a backdrop switches to Cinema. Each artwork type keeps its own selection.
2. Choose **Split**, **Cinema** or **Stub**. Drag the scan, title, date or artwork in the preview. Adjust the format, lettering, caption, date, ticket angle and size. Open **Artwork & color** to adjust the image and colors. Only the original scan shows its printed screen and seat.
3. Choose **Apply design to all** to share the layout and styling while keeping each film, date and caption. **Save PNG** renders the current design at 2400 pixels wide. **ZIP** renders the batch. **Save gallery** creates an HTML gallery with the editable settings and original ticket images.

### Artwork sources

Poster Studio works online without a personal API key. Filter by source or language, or sort by the resolution of the images the editor receives. The browser checks availability and filters out visually similar copies. Choices vary by movie.

- **TMDB** supplies posters and backdrops from a daily index of current and earlier image paths. **Use online logos** enables MetaHub logos and backgrounds for the batch. Missing logos fall back to the title.
- **Search Wikimedia** checks Wikidata for matching film IDs, follows links to English and Thai Wikipedia, and looks for additional files on Wikimedia Commons. Check the thumbnails before applying a title search result. Under Posters, **Find more editions** checks up to twelve additional Wikipedia editions for a linked movie. Language tags refer to the article. Use the file links to review credits and usage terms.
- **More sources & imports** links to the full TMDB gallery and external sites including Fanart.tv, The Poster Database, MediUX, MoviePosterDB and TheTVDB. Bring artwork from these sites into the active tab by pasting or dropping images or choosing **Add images**. You can also paste several TMDB image addresses at once. Files can be PNG, JPEG or WebP, up to 12 MB each.

The scanner passes crops directly between browser tabs. TMDB receives image paths. Enabling MetaHub shares public IMDb movie IDs. A Wikimedia search sends the displayed movie query and requests related public pages and images. Ticket scans stay on your device. Saved galleries contain your scans and any selected images you uploaded. They retrieve selected online artwork when opened.

### Browse the full TMDB gallery

**Automatic galleries on Windows**. [Download the portable x64 studio](https://shaded-dude.github.io/ticket-cut/Poster-Studio-Windows.zip), extract the folder and open **Poster Studio.exe**. Keep the files together. It uses the Microsoft Edge WebView2 runtime that comes with current Windows installations. No extension, API key or clipboard step is needed.

Open **Artwork Browser** on a matched movie. Posters appear as the app reads each public TMDB language group in turn. Use the language filter while it loads, pause or resume, and choose a thumbnail to preview it. The Logos and Backdrops tabs can load their own galleries. Closing the browser stops further requests. Reopening it reuses the session’s results. If TMDB requests browser verification, limits access or changes the gallery, available images stay selectable and the studio reports incomplete results.

The Windows app is for personal, non-commercial use. It contacts TMDB directly with a movie ID, an artwork type and language, and requests images for the preview. No local web server is needed. Files and ticket scans stay on your computer. The Windows version is built from [the desktop sources](design/desktop) and the same studio HTML as the website.

**Browser version**. GitHub Pages supports the indexed posters and the following import options.

1. Choose **Artwork Browser**. **Change film** accepts a title or a TMDB movie or gallery URL. A pasted link matches by numeric movie ID. [Try the Spider-Man example](https://shaded-dude.github.io/ticket-cut/studio.html#tmdb=969681).
2. Pick **Posters**, **Logos** or **Backdrops**, select a language and click **Search TMDB**. The official movie gallery opens in another tab. Choose **Site default** to use TMDB’s initial language.
3. On TMDB press **Ctrl+A**, then **Ctrl+C**. Return to the Artwork Browser and press **Ctrl+V**. Use ⌘ on Mac. You can also drag a single image. Repeat for other languages. The browser keeps imported choices for the session and saves the selected artwork in your gallery.
4. Choose a thumbnail and confirm with **Use poster**, **Use logo** or **Use backdrop**. The resolution below a thumbnail is the original size when TMDB supplies it. Poster Studio tries the original poster or backdrop up to 12 megapixels and can fall back to a smaller version.

**Optional automatic import for the hosted studio**. [Download the Chrome or Edge helper](https://shaded-dude.github.io/ticket-cut/tmdb-helper.zip), unzip it and open your browser's Extensions page. Enable Developer mode and choose Load unpacked. Select the extracted folder and refresh Poster Studio. Clicking **Search TMDB** now returns artwork from the opened page automatically. The helper needs no account, API token or server. If no results return, use the copy and paste steps.

The helper runs on the hosted Poster Studio and TMDB movie image pages. A click creates a one-time pairing for that film and artwork type. It passes only public image links, type, dimensions and language back to the requesting tab. There is no clipboard, cookie or storage permission. The source is in [design/helper](design/helper).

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

Cropping and text recognition run in your browser. Your scans stay on your device. Leave **Online title lookup** off to enter titles manually. You can also download [index.html](https://github.com/shaded-dude/ticket-cut/raw/refs/heads/main/index.html) and open it in a modern browser without a local server.

### Search TMDB

Turn on **Online title lookup**. Ticket Cut checks saved choices, then searches its online TMDB index as it reads each ticket. It compares release years to the ticket date and uses clear matches in filenames. You can also type part of a movie's English or original title to see suggestions right in the editor. No TMDB account or API token is needed.

The browser fetches numbered groups of titles from GitHub Pages and ranks them on your device. If a printed title is uncertain, Ticket Cut sends the title text to Wikidata as a backup. Typing in the editor checks the TMDB index. Select **Wikidata** to send a typed search there.

### Data updates

The Pages workflow builds the index on pushes and is scheduled to refresh it daily. It joins [TMDB daily movie exports](https://developer.themoviedb.org/docs/daily-id-exports) with TMDB metadata from [alanvourch/tmdb-movies-daily-updates](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). Ticket Cut selects titles, release years, poster paths and IMDb IDs, computes ranking weights and groups entries for search. Source downloads stay on the build runner. A failed refresh leaves the last successful site available. Coverage of translated and alternate titles may differ from live TMDB search.

### Building the pages

Run `python3 design/build.py` from the repository root to assemble both HTML pages in `site/`. The scanner's bundled viewer and the designer use the same `design/renderer.js` and `design/gallery.html`. Run `python3 build_index.py` to build the lookup files in `site/lookup/v1/`, followed by `python3 design/editions.py` for the poster and backdrop indexes.

Additional poster paths come from previous versions of the daily dataset and [Asaniczka’s Full TMDB Movies Dataset](https://www.kaggle.com/datasets/asaniczka/tmdb-movies-dataset-2023-930k-movies), available under the [Open Data Commons Attribution License](https://opendatacommons.org/licenses/by/1-0/). The index stores movie IDs and TMDB image paths. Poster images load online.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB. The [TMDB logo](https://commons.wikimedia.org/wiki/File:Tmdb.new.logo.svg) is included in the app's credits.

Text recognition uses [Tesseract.js-core](https://github.com/naptha/tesseract.js-core), [Tesseract OCR](https://github.com/tesseract-ocr/tesseract), and English trained data. The bundled OCR license is included in `index.html`.
