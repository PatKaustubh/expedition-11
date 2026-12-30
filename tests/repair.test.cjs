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
  assert.equal((await send({question:'Explain vectors'}, {})).status, 503);
  const result = await send({mode:'doubt',question:'Explain vectors'});
  assert.equal(result.status, 200);
  assert.equal((await result.json()).answer, 'Worked explanation');
  assert.equal(model, '@cf/meta/llama-3.1-8b-instruct-fp8-fast');
  const fallback = await send({question:'Explain vectors'}, { AI: { run: async id => {
    if (id.includes('3.1')) throw Error('temporary failure');
    return { response: 'Fallback explanation' };
  } } });
  assert.equal((await fallback.json()).answer, 'Fallback explanation');
  const transcribe=(options)=>send({mode:'transcribe',jpeg:'/9j/AAAA',choices:true},{AI:{run:async()=>({response:JSON.stringify({stem:'Find x',options,diagram:false,unclear:false})})}});
  assert.equal((await send({mode:'transcribe',jpeg:'invalid',choices:true})).status,400);
  assert.equal((await transcribe(['1','2'])).status,422);
  assert.deepEqual(await (await transcribe(['one','two','three','four'])).json(),{stem:'Find x',options:['one','two','three','four'],diagram:false});
  const archive = path.resolve(__dirname, '../pyq-archive');
  const manifest = JSON.parse(fs.readFileSync(path.join(archive,'availability.json')));
  for (const [subject, years] of Object.entries(manifest)) for (const year of years) {
    const doc = JSON.parse(fs.readFileSync(path.join(archive, subject+'_'+year+'.json')));
    assert.ok(doc.questions.length || doc.pages.length);
  }
  console.log('PASS AI handler and archive snapshots');
})().catch(e => { console.error(e); process.exitCode = 1; });
