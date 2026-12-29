# AI and PYQ configuration

The AI endpoint uses Cloudflare Workers AI with the AI binding in wrangler.toml.
Cloudflare Pages must deploy the Functions directory and enable that binding.
The model is @cf/meta/llama-3.1-8b-instruct-fp8-fast. Check Cloudflare
Functions logs and Workers AI usage if inference fails.

The app reads pyqBank/_availability and pyqBank/{subject}_{year} from
Firestore. Browser reads require appropriate Firestore rules, anonymous
authentication and, when enforced, a valid App Check token for the deployed
domain. Configure the web app's reCAPTCHA provider and domain in Firebase
App Check. Preserve existing security rules when adding a narrowly scoped
read rule for pyqBank. Do not grant public writes.

The public pyq-archive directory is a snapshot of the student-facing PYQ
records. It is used when Firestore cannot be read. Unlabelled records appear
under All archive questions. A year containing only extracted pages is
available as reference reading. Exam-specific filters require exam metadata.

To refresh the public snapshot after changing Firestore, install
firebase-admin locally and set GOOGLE_APPLICATION_CREDENTIALS to an
authorized service-account file outside the repository. Run
node scripts/export-pyq-archive.cjs, review the generated public files and
commit the intended changes. Never commit the service-account key.
