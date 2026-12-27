import 'server-only';
import { certificate } from './certificate.js';
import { idCard } from './id-card.js';

/** doc: { number, token, data, preview } -> PDF bytes */
export const renderDocument = (type, doc) => (type === 'idCard' ? idCard(doc) : certificate(doc));
