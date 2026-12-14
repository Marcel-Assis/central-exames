import {Client} from 'pg';
import {createWorker} from './core.mjs';
export {OwnerAttempts} from './owner-limiter.mjs';
// Hyperdrive supplies a per-request connection string. Its origin TLS/cache are configured separately.
export default createWorker({makeClient:connectionString=>new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:20000})});
