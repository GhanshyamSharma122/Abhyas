import { Mistake } from '../models/Mistake.js';
import { AppError } from '../utils/AppError.js';

export async function listMistakes(userId) {
  return Mistake.find({ userId, mastered: false }).sort({ lastWrongAt: -1 });
}

export async function patchMistake(userId, id, patch) {
  const mistake = await Mistake.findOne({ _id: id, userId });
  if (!mistake) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  if (patch.mastered !== undefined) {
    mistake.mastered = patch.mastered;
  }
  if (patch.wrongAnswer !== undefined) {
    mistake.selectedIndex = patch.wrongAnswer;
    mistake.wrongCount += 1;
    mistake.mastered = false;
    mistake.lastWrongAt = new Date();
  }
  await mistake.save();
  return mistake;
}

export async function deleteMistake(userId, id) {
  const res = await Mistake.deleteOne({ _id: id, userId });
  if (res.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Not found.');
}
