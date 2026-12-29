const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const { onRequestPost } = await import('../ai-explain.js');
  let model;
  const env = { AI: { run: async (id, input) => {
    model = id;
    assert.ok(input.messages.length);
    return { response: 'Worked explanation' };
  } } };
  const send = (body, binding = env) => onRequestPost({
    env: binding, request: new Request('https://example.test/api/ai-explain', {
      method: 'POST', body: JSON.stringify(body)
    })
  });
  assert.equal((await send(null)).status, 400);
  assert.equal((await send({question:'Explain vectors'}, {})).status, 500);
  const result = await send({mode:'doubt',question:'Explain vectors'});
  assert.equal(result.status, 200);
  assert.equal((await result.json()).answer, 'Worked explanation');
  assert.equal(model, '@cf/meta/llama-3.1-8b-instruct-fp8-fast');
  const archive = path.resolve(__dirname, '../pyq-archive');
  const manifest = JSON.parse(fs.readFileSync(path.join(archive,'availability.json')));
  for (const [subject, years] of Object.entries(manifest)) for (const year of years) {
    const doc = JSON.parse(fs.readFileSync(path.join(archive, subject+'_'+year+'.json')));
    assert.ok(doc.questions.length || doc.pages.length);
  }
  console.log('PASS AI handler and archive snapshots');
})().catch(e => { console.error(e); process.exitCode = 1; });
