// Lift wait times for Mammoth, as the Ikon Pass app shows them.
// The app reads them from a public Skilynx file that covers 62 resorts and changes about once a minute.
// Browsers can't fetch it themselves (it sends no CORS headers, and it's a 5.7 MB zip), so this
// fetches it, keeps Mammoth's lifts, and answers with a few hundred bytes keyed by the lift ids
// in Mammoth's own feed, which the board already uses.
const zlib = require('zlib');

const SOURCE = 'https://cdn.skilynx.com/resort_info/14a04e72-54eb-11e9-835a-9fac828513d2/16d60453-e5c7-464a-bbab-ef1cbb058829/resortinfo.zip';
const RESORT = '9baf3e88-55ac-11e5-8709-2db91a5660df'; // Mammoth

// Lift id in Mammoth's feed -> Skilynx lift GUID. The two feeds name lifts differently
// ("Panorama Lower" and "Panorama Lwr"), so they are matched once, by hand, here.
const LIFTS = {
  776: '0b08d266-bd0d-4f4b-962e-50ee1c7d9f05', // Broadway Express 1
  777: '054bac04-8a77-40f6-8653-cded97368740', // Stump Alley Express 2
  778: '805ea3f0-52e2-41de-82a9-039a1ef03fd2', // Face Lift Express 3
  779: '48159b85-adbd-42dd-9198-f6badef71431', // Roller Coaster Express 4
  780: '4f05492a-87aa-4e4c-ad09-784b3d76b75c', // High 5 Express
  781: '516bbffe-6d21-418d-a054-35ff8b418873', // Unbound Express 6
  782: '595896ce-1835-4331-aeb2-274745f78c16', // Chair 7
  783: '3565ddd9-3647-49ce-89b9-6c4afefe35ec', // Chair 8
  784: 'b2ea93db-abd2-4a6a-abc8-c222a914e20e', // Cloud Nine Express 9
  785: '462aef23-796a-4abb-b417-8d9e3c280719', // Gold Rush Express 10
  786: 'c5a2067b-d02f-4d7b-9724-52e0764f9be8', // Discovery Express 11
  787: '7053d3ea-6829-4c2c-9f76-5357712de854', // Chair 12
  788: '2b21e818-6317-46c2-b744-d5a568c7d4b4', // Chair 13
  789: 'f81819f2-5bf5-4bc4-9e62-78578fc0a7c3', // Chair 14
  790: '71eaa938-2b83-4dda-bdb6-1bf5da5086d8', // Eagle Express 15
  791: 'dfc34f5a-d3af-4bf3-8726-b5cbef2556c4', // Canyon Express 16
  792: 'd83d6fb9-df9c-4372-8d6b-4548f0b87689', // Schoolyard Express 17
  793: '454b8d93-731d-466f-bc70-77118493fabb', // Chair 20
  794: 'b5006a23-a19c-463b-9433-b220837c7c39', // Chair 21
  795: 'd0881271-40d5-4860-91f9-dd372eba932a', // Chair 22
  796: '0ca61366-553f-4738-8494-928ff7a00651', // Chair 23
  797: 'cc6099c2-9eeb-47f7-8334-11a0d7912f47', // Chair 25
  798: '5ad64d33-3cb2-4845-b4de-519e23a32259', // Panorama Lower
  799: '9db2d02c-d068-4486-8fcb-5f5fee18156e', // Panorama Upper
  800: '3fb403a9-6e09-4c1b-8048-0ddf702f31ee', // Village Gondola
};

// A file inside a zip, by its name without folders, found through the zip's central directory
function unzipOne(buf, name) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Not a zip');
  let at = buf.readUInt32LE(end + 16);
  for (let n = buf.readUInt16LE(end + 10); n > 0; n--) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error('Bad zip directory');
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28), extra = buf.readUInt16LE(at + 30), note = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    if (buf.toString('utf8', at + 46, at + 46 + nameLen).split('/').pop() === name) { // stored as ./resortinfo.txt
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28), data = buf.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return zlib.inflateRawSync(data);
      throw new Error('Unsupported zip method ' + method);
    }
    at += 46 + nameLen + extra + note;
  }
  throw new Error(name + ' not in zip');
}

// "2027-01-01 00:37:04" is UTC
const utc = s => { const d = new Date(String(s).replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d.toISOString(); };

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const r = await fetch(SOURCE, {signal: AbortSignal.timeout(15000)});
    if (!r.ok) throw new Error('Skilynx HTTP ' + r.status);
    const {info} = JSON.parse(unzipOne(Buffer.from(await r.arrayBuffer()), 'resortinfo.txt'));
    const mine = new Map(info.lift_info.filter(l => l.resort_guid === RESORT).map(l => [l.obj_guid, l]));
    if (!mine.size) throw new Error('Mammoth is missing from the Skilynx file');
    const lifts = {};
    for (const [id, guid] of Object.entries(LIFTS)) {
      const l = mine.get(guid);
      if (l) lifts[id] = {status: l.status, seconds: l.wait_time, text: l.wait_time_string, modified: utc(l.modified)};
    }
    // The file changes about once a minute, and the board asks once a minute: one fetch serves every screen for 30 s
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({modified: utc(info.modified), lifts}));
  } catch (e) {
    console.error('Wait times failed:', e);
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({error: e.message}));
  }
};
