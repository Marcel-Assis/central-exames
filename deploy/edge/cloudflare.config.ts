import {bindings,defineConfig,exports} from 'cf/config';
import * as entrypoint from './worker/index.mjs' with {type:'cf-worker'};
// This build target is intentionally disabled; use only synthetic data and an approved private origin.
export default defineConfig({
 worker:{
  name:'central-exames-homologacao',
  entrypoint,
  compatibilityDate:'2026-12-13',
  compatibilityFlags:['nodejs_compat'],
  workersDev:false,
  previewUrls:false,
  observability:{enabled:false},
  assets:{runWorkerFirst:true,htmlHandling:'none',notFoundHandling:'none'},
  exports:{OwnerAttempts:exports.durableObject({storage:'sqlite'})},
  env:{
   ASSETS:bindings.assets(),
   HYPERDRIVE:bindings.hyperdrive({id:'00000000000000000000000000000000'}),
   AUTH_LIMIT:bindings.rateLimit({namespace:'19001',simple:{limit:20,period:60}}),
   API_LIMIT:bindings.rateLimit({namespace:'19002',simple:{limit:240,period:60}}),
   OWNER_ATTEMPTS:bindings.durableObject({worker:'central-exames-homologacao',exportName:'OwnerAttempts'}),
   EXAMES_HOMOLOGATION:bindings.text('true'),
   EXAMES_EDGE_ENABLED:bindings.text('false'),
   EXAMES_EDGE_OWNER_SYNTHETIC:bindings.text('false'),
   EXAMES_OFFLINE_HOMOLOGATION:bindings.text('false'),
   SUPABASE_URL:bindings.text('https://yowtiubkjsrnihmyblgl.supabase.co'),
   EXAMES_CLINIC_ID:bindings.text('00000000-0000-4000-8000-000000000001'),
   EXAMES_ORIGIN:bindings.text('https://disabled.invalid'),
   SUPABASE_PUBLISHABLE_KEY:bindings.secret(),
   SUPABASE_AUTH_ADMIN_JWT:bindings.secret(),
   EXAMES_CPF_LOOKUP_KEY:bindings.secret(),
   EXAMES_CPF_ENCRYPTION_KEY:bindings.secret(),
   EXAMES_OFFLINE_KEY:bindings.secret()
  }
 }
});
