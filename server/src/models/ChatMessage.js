import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    loop: { type: Number, default: 1, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true, trim: true, maxlength: 60 },
    userRole: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    text: { type: String, required: true, trim: true, maxlength: 400 },
  },
  { timestamps: true },
);

chatMessageSchema.index({ matchId: 1, loop: 1, createdAt: -1 });

export const ChatMessage =
  mongoose.models.ChatMessage || mongoose.model('ChatMessage', chatMessageSchema);

export function toPublicChatMessage(doc) {
  return {
    type: 'chat',
    id: doc._id.toString(),
    matchId: doc.matchId,
    loop: doc.loop || 1,
    userId: doc.userId,
    userName: doc.userName,
    userRole: doc.userRole,
    text: doc.text,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  };
}
