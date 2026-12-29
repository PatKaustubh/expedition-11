# PYQ archives

The app reads `pyqBank` in Firestore first and falls back to the matching
public JSON snapshot in `pyq-archive`. The existing `math_YEAR`,
`physics_YEAR` and `chemistry_YEAR` documents remain untouched.

- `advanced_SUBJECT_YEAR` contains visual JEE Advanced Papers 1 and 2
  for 2023–2026. The 2025–2026 records include keys where the official
  paper provides them. Other records are available for self-study.
- `mainVisual_SUBJECT_YEAR` contains one representative JEE Main B.E./B.Tech
  paper per year for 2023–2026. Question IDs are matched to the NTA final
  key. Dropped or unmatched questions remain in self-study mode.
- `mainPapers_YEAR` lists additional official NTA PDFs. These are whole
  papers and open outside the question viewer.
- Images preserve the source notation and diagrams and are served from
  `pyq-images`. The answer checker reports full correctness, without
  applying exam-specific partial or negative marking.

The archive build scripts require Python, PyMuPDF and Pillow. Run
`scripts/build-main-paper-catalog.py`, then
`scripts/build-main-visual-archive.py` and
`scripts/build-advanced-archive.py`. Check source availability and counts
before publishing. The Main builder uses the matching session's final key.

Set `GOOGLE_APPLICATION_CREDENTIALS` to a service account file outside
the repository. `node scripts/import-expanded-pyq.cjs` is a dry run.
Add `--apply` to create new documents and merge availability metadata.
It refuses to overwrite differing documents. For reviewed corrections to
the Main documents, `scripts/refresh-main-pyq.cjs` validates the document
namespace and writes a backup before an explicit `--apply` refresh.
Never commit credentials.
