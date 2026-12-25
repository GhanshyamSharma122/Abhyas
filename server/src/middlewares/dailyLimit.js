// The daily AI limit (plan §12.6) is enforced inside services through
// usage.service.consume(userId, task). This module only exposes it under the
// middleware name used by the file tree.
export { consume as dailyLimit } from '../services/usage.service.js';
