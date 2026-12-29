// Import the reviewed public archive snapshots into the existing Firestore project.
// Dry run by default. Set GOOGLE_APPLICATION_CREDENTIALS to the service account
// path outside this repository, then pass --apply to publish new documents.
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const admin = require('firebase-admin');
const projectId = 'expedition-11-3c997';
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) throw Error('Set GOOGLE_APPLICATION_CREDENTIALS.');
admin.initializeApp({credential: admin.credential.applicationDefault(), projectId});
const db = admin.firestore();
const dir = path.resolve(__dirname, '../pyq-archive');
const read = name => JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8'));
const apply = process.argv.includes('--apply');
(async () => {
  const collection = db.collection('pyqBank');
  const advanced = read('advanced-availability');
  const years = read('main-paper-availability');
  const docs = {};
  for (const subject of ['math','physics','chemistry']) {
    for (const year of advanced[subject]) docs['advanced_' + subject + '_' + year] = read('advanced_' + subject + '_' + year);
    for (const year of years) docs['mainVisual_' + subject + '_' + year] = read('mainVisual_' + subject + '_' + year);
  }
  for (const year of years) docs['mainPapers_' + year] = read('mainPapers_' + year);
  const existing = await db.getAll(...Object.keys(docs).map(id => collection.doc(id)));
  const collisions = existing.filter(s => s.exists && !isDeepStrictEqual(s.data(), docs[s.id]));
  if (collisions.length) throw Error('Existing documents differ; refusing to overwrite: ' + collisions.map(s => s.id).join(', '));
  console.log((apply ? 'Publishing' : 'Dry run') + ' ' + Object.keys(docs).length + ' archive documents to ' + projectId);
  if (apply) {
    // create() protects against concurrent changes and preserves existing records.
    for (const snap of existing) if (!snap.exists) await collection.doc(snap.id).create(docs[snap.id]);
    await db.runTransaction(async tx => {
      const a = collection.doc('_advancedAvailability'), m = collection.doc('_mainPaperAvailability');
      const [oldA, oldM] = await Promise.all([tx.get(a),tx.get(m)]);
      const union = (x,y) => [...new Set([...(Array.isArray(x)?x:[]),...y])].sort((a,b)=>a-b);
      const merged = {...(oldA.exists ? oldA.data() : {})};
      for (const subject of ['math','physics','chemistry']) merged[subject] = union(merged[subject],advanced[subject]);
      tx.set(a,merged);
      tx.set(m,{years:union(oldM.exists ? oldM.data().years : [],years)});
    });
    const verify = await db.getAll(...Object.keys(docs).map(id => collection.doc(id)));
    if (verify.some(s => !s.exists)) throw Error('Verification failed.');
    console.log('Verified ' + verify.length + ' documents.');
  }
  await admin.app().delete();
})().catch(e => { console.error(e.message); process.exitCode=1; });
