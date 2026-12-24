import { Prediction } from '../models/Prediction.js';

export const BUCKETS = ['0-5', '6-10', '11+'];

export function bucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function pointsForPrediction(predicted, actual) {
  const i = BUCKETS.indexOf(predicted);
  const j = BUCKETS.indexOf(actual);
  if (i === -1 || j === -1) return 0;
  const diff = Math.abs(i - j);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

export async function settleOverPredictions({ matchId, loop, innings, over, overRuns }) {
  const actual = bucketForRuns(overRuns);
  const pending = await Prediction.find({
    matchId,
    loop,
    innings,
    over,
    points: null,
  });

  if (!pending.length) return [];

  await Promise.all(
    pending.map((doc) => {
      doc.points = pointsForPrediction(doc.bucket, actual);
      return doc.save();
    }),
  );

  return pending;
}
