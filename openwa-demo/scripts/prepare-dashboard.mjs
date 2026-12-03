import { existsSync, readFileSync, writeFileSync } from 'node:fs';

// O bundle do painel 5.15.1 inclui um import de Node sem bindings no navegador.
const entry = new URL('../node_modules/@open-wa/api/dashboard-neo/dist/assets/index-CIChe8lF.js', import.meta.url);
if (existsSync(entry)) {
  const original = readFileSync(entry, 'utf8');
  const fixed = original.replace('import"@open-wa/schema";', '');
  if (fixed !== original) writeFileSync(entry, fixed);
}
