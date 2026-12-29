/**
 * Copies every Firestore document (subcollections included) from one Firebase project to another.
 * Document ids and field types are kept. The old project is only read.
 *
 *   npm install --no-save firebase-admin
 *   node scripts/migrate-firestore.js <old-key.json> <new-key.json> [--dry-run]
 *
 * Keys are service account files (Project settings > Service accounts). Keep them outside the repo.
 * Documents in the new project that have the same path are overwritten.
 */
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, DocumentReference } = require('firebase-admin/firestore');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const [source, target] = args.filter((arg) => !arg.startsWith('--'));
if (!source || !target) {
  console.error('Usage: node scripts/migrate-firestore.js <old-key.json> <new-key.json> [--dry-run]');
  process.exit(1);
}

// With the emulator there are no keys: the two arguments are project ids.
const connect = (arg, name) => {
  if (process.env.FIRESTORE_EMULATOR_HOST) return { projectId: arg, db: getFirestore(initializeApp({ projectId: arg }, name)) };
  const key = require(path.resolve(arg));
  return { projectId: key.project_id, db: getFirestore(initializeApp({ credential: cert(key) }, name)) };
};

const from = connect(source, 'from');
const to = connect(target, 'to');
if (from.projectId === to.projectId) {
  console.error('Both arguments point to the same project.');
  process.exit(1);
}

// References stored inside documents must point at the new project.
const convert = (value) => {
  if (value instanceof DocumentReference) return to.db.doc(value.path);
  if (Array.isArray(value)) return value.map(convert);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, convert(item)]));
  }
  return value;
};

const counts = {};
const writer = to.db.bulkWriter();
let failed = 0;

const copy = async (collection) => {
  // listDocuments also returns parents that only hold subcollections.
  const refs = await collection.listDocuments();
  for (const ref of refs) {
    const snapshot = await ref.get();
    if (snapshot.exists) {
      counts[collection.id] = (counts[collection.id] || 0) + 1;
      if (!dryRun) {
        writer.set(to.db.doc(ref.path), convert(snapshot.data())).catch((error) => {
          failed += 1;
          console.error(`Failed: ${ref.path}: ${error.message}`);
        });
      }
    }
    for (const child of await ref.listCollections()) await copy(child);
  }
};

(async () => {
  console.log(`${dryRun ? 'Counting' : 'Copying'}: ${from.projectId} -> ${to.projectId}`);
  for (const collection of await from.db.listCollections()) await copy(collection);
  await writer.close();
  console.table(counts);
  if (failed) {
    console.error(`${failed} documents failed. Run the script again.`);
    process.exit(1);
  }
  console.log(dryRun ? 'Dry run: nothing was written.' : 'Done.');
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
