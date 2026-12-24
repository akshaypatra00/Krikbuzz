import mongoose from 'mongoose';

const newsCacheSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    articles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    fetchedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export const NewsCache =
  mongoose.models.NewsCache || mongoose.model('NewsCache', newsCacheSchema);
