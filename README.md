# On Air

Website for the Information Organisation group project: a searchable archive of German political TV interviews (PolInterviews), with three views:

- **Explore:** search and filter transcript segments by topic, party, format and year
- **Trends:** topic airtime per year
- **Overton view:** the range of party positions heard per topic and year

Plain HTML, CSS and JavaScript, with no libraries and no build step. All the code is in `app.js`, and the data format is in `DATA_FORMAT.md`.

## Run it locally

Opening `index.html` directly won't load the data. Instead, in this folder run:

```
python3 -m http.server
```

Then open http://localhost:8000.

## Update the data

Replace the files in `data/` with real ones in the same format and refresh the page. Nothing else needs to change.
