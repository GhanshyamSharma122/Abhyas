export function respond(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

export function respondList(res, data, meta, status = 200) {
  return res.status(status).json({ success: true, data, meta });
}

export function sendError(res, status, code, message, details = []) {
  return res.status(status).json({ success: false, error: { code, message, details } });
}
