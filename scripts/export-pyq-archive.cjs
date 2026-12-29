const fs = require('node:fs');
const path = require('node:path');
const admin = require('firebase-admin');
// Set GOOGLE_APPLICATION_CREDENTIALS to a service-account file outside this repository.
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) throw Error('Set GOOGLE_APPLICATION_CREDENTIALS first.');
admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: 'expedition-11-3c997' });
const output = path.resolve(__dirname, '../pyq-archive');
(async () => {
  const snap = await admin.firestore().collection('pyqBank').get();
  fs.mkdirSync(output, { recursive: true });
  const manifest = { math: [], physics: [], chemistry: [] };
  for (const doc of snap.docs) {
    const match = /^(math|physics|chemistry)_(\d{4})$/.exec(doc.id);
    if (!match) continue;
    const [, subject, year] = match;
    const data = doc.data();
    const questions = (Array.isArray(data.questions) ? data.questions : []).map(q => {
      const out = {};
      for (const field of ['q','opts','ans','sol','sourcePage','exam','examType']) {
        if (q[field] !== undefined && q[field] !== null) out[field] = q[field];
      }
      return out;
    });
    const pages = (Array.isArray(data.pages) ? data.pages : []).map(p => ({
      pageNumber: p.pageNumber || p.number || null, text: String(p.text || '')
    }));
    if (!questions.length && !pages.length) continue;
    fs.writeFileSync(path.join(output, doc.id + '.json'), JSON.stringify({ questions, pages }));
    manifest[subject].push(Number(year));
    console.log(doc.id, questions.length, 'questions', pages.length, 'pages');
  }
  for (const years of Object.values(manifest)) years.sort((a,b) => a-b);
  fs.writeFileSync(path.join(output, 'availability.json'), JSON.stringify(manifest));
  await admin.app().delete();
})().catch(e => { console.error(e.message); process.exitCode = 1; });
