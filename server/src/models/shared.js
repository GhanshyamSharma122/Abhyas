function isObjectId(v) {
  return v && typeof v === 'object' && (v._bsontype === 'ObjectId' || v.constructor?.name === 'ObjectId');
}

function walk(v) {
  if (!v || typeof v !== 'object') return;
  if (v instanceof Date || Buffer.isBuffer(v) || isObjectId(v)) return;
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i += 1) {
      if (isObjectId(v[i])) v[i] = String(v[i]);
      else walk(v[i]);
    }
    return;
  }
  if (v._id !== undefined) {
    v.id = String(v._id);
    delete v._id;
  }
  for (const key of Object.keys(v)) {
    const val = v[key];
    if (isObjectId(val)) v[key] = String(val);
    else if (val && typeof val === 'object') walk(val);
  }
}

// Shared toJSON transform: renames _id to id (including subdocuments) and stringifies ObjectIds.
export function idTransform(_doc, ret) {
  walk(ret);
  return ret;
}

export const baseSchemaOptions = {
  timestamps: true,
  versionKey: false,
  toJSON: { transform: idTransform },
  toObject: { transform: idTransform },
};

export function applyBase(schema) {
  schema.set('timestamps', true);
  schema.set('versionKey', false);
  schema.set('toJSON', { transform: idTransform });
  schema.set('toObject', { transform: idTransform });
  return schema;
}
