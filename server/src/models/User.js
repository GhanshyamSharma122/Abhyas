import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    settings: {
      language: { type: String, enum: ['en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN', 'as-IN', 'ur-IN', 'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN'], default: 'en-IN' },
      gradingMode: { type: String, enum: ['lenient', 'balanced', 'strict'], default: 'balanced' },
      autoRead: { type: Boolean, default: false },
    },
  },
  { timestamps: true, versionKey: false },
);

applyBase(userSchema);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    settings: {
      language: this.settings?.language ?? 'en-IN',
      gradingMode: this.settings?.gradingMode ?? 'balanced',
      autoRead: this.settings?.autoRead ?? false,
    },
  };
};

// Never expose the password hash even if it was selected.
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash;
    const out = { ...ret, id: String(ret._id) };
    delete out._id;
    return out;
  },
});

export const User = mongoose.model('User', userSchema);
