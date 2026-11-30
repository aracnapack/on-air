# Data format for the website

The site reads three JSON files from `data/`. Anything in this format shows up on the site automatically; right now all three hold dummy data.

## 1. `data/turns.json` (Till + Dounia)

A list with one object per speaker turn:

```json
{
  "turn_id": "vid012_t034",
  "video_id": "vid012",
  "format": "Maischberger",
  "year": 2022,
  "speaker": "Olaf Scholz",
  "role": "politician",
  "party": "SPD",
  "start_seconds": 751,
  "video_url": "https://www.ardmediathek.de/…",
  "text": "Original German text of the turn",
  "n_words": 143,
  "topics": [
    {"topic": "migration", "subtopic": "asylum", "confidence": 0.82},
    {"topic": "economy", "subtopic": "jobs", "confidence": 0.41}
  ]
}
```

- `role`: `"politician"` or `"interviewer"`. Interviewers get `"party": null`.
- `start_seconds`: when the turn starts in the video, in seconds. Use `null` if it's missing.
- `video_url`: link to the full interview, or `null` if we don't have one. The site adds the timestamp itself.
- `n_words`: word count of `text`. This is what "airtime" means on the site.
- `topics`: everything the classifier assigns, with confidence 0 to 1. Use the `id`s from `topics.json`. `subtopic` is optional.

## 2. `data/topics.json` (Taisce)

```json
{
  "topics": [
    {
      "id": "migration",
      "label_en": "Migration & Asylum",
      "label_de": "Migration & Asyl",
      "description": "Asylum, integration, borders.",
      "ches_dimension": "immigrate_policy",
      "subtopics": [{"id": "asylum", "label_en": "Asylum", "label_de": "Asyl"}]
    }
  ],
  "dimensions": [
    {"id": "immigrate_policy", "label": "Immigration policy",
     "low_label": "More open", "high_label": "More restrictive"}
  ]
}
```

- `ches_dimension`: the matching CHES variable, or `null` if there isn't one. Topics with `null` don't appear in the Overton view.
- This should match the .ttl vocabulary: same IDs, same labels.

## 3. `data/positions.json` (CHES)

```json
{"party": "SPD", "dimension": "immigrate_policy", "wave": 2019, "score": 4.0}
```

One row per party, dimension and survey wave (2019 and 2024). Scores are 0 to 10, as in CHES. The site uses the 2019 wave for 2020 to 2023 and the 2024 wave for 2024.
