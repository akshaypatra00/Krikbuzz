import { DEMO_MATCH, Match } from '../models/Match.js';

export async function seedDemoMatch() {
  await Match.updateOne(
    { id: DEMO_MATCH.id },
    { $setOnInsert: DEMO_MATCH },
    { upsert: true },
  );
  return Match.findOne({ id: DEMO_MATCH.id });
}
