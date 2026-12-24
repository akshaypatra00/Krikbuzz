import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    userName: { type: String, required: true, trim: true, maxlength: 60 },
    matchId: { type: String, required: true },
    loop: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    points: { type: Number, default: null },
  },
  { timestamps: true },
);

predictionSchema.index(
  { userId: 1, matchId: 1, loop: 1, innings: 1, over: 1 },
  { unique: true },
);

export const Prediction =
  mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);

export function toPublicPrediction(doc) {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    userName: doc.userName,
    matchId: doc.matchId,
    loop: doc.loop,
    innings: doc.innings,
    over: doc.over,
    bucket: doc.bucket,
    points: doc.points,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  };
}
