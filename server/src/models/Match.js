import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    teams: { type: [String], required: true },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed'],
      default: 'scheduled',
    },
    currentInnings: { type: Number, default: 1 },
    loop: { type: Number, default: 1 },
    battingIndex: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);

export const DEMO_MATCH = {
  id: 'demo',
  teams: ['Harbour Hawks', 'Red Fort Riders'],
  status: 'scheduled',
  currentInnings: 1,
  loop: 1,
};

export function toPublicMatch(match, score) {
  const battingIndex = match.battingIndex || 0;
  return {
    id: match.id,
    teams: match.teams,
    status: match.status,
    currentInnings: match.currentInnings,
    loop: match.loop,
    battingTeam: match.teams[battingIndex],
    bowlingTeam: match.teams[battingIndex === 0 ? 1 : 0],
    score: score || { runs: 0, wickets: 0, overs: '0.0', runRate: 0 },
  };
}
