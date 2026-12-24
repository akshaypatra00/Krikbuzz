import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    loop: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    ball: { type: Number, required: true },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    runs: { type: Number, required: true },
    extra: { type: String, default: null },
    wicket: { type: String, default: null },
    commentary: { type: String, default: '' },
  },
  { timestamps: true },
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);

export function toPublicBall(ball, score) {
  return {
    type: 'ball',
    matchId: ball.matchId,
    seq: ball.seq,
    loop: ball.loop,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    batter: ball.batter,
    bowler: ball.bowler,
    runs: ball.runs,
    extra: ball.extra,
    wicket: ball.wicket,
    commentary: ball.commentary,
    ...(score ? { score } : {}),
  };
}
