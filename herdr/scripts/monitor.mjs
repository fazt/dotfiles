// Monitor de procesos en un pane temporal (prefix+Shift+M): el primero que
// haya entre btop, btm (bottom) y htop. Se cierra al salir con q.
//
// En Windows btop es btop4win (winget install aristocratos.btop4win), que
// winget deja con el alias btop.
//
// Para ver cual abriria sin abrirlo:
//   HERDR_MONITOR_DRYRUN=1 node monitor.mjs
// Para forzar uno:
//   HERDR_MONITOR_CMD=htop node monitor.mjs

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

const WIN = process.platform === 'win32';

// El pane hereda el PATH del servidor de herdr, que en Linux puede arrancar sin
// ~/.local/bin ni los shims de mise, y en Windows no ve lo instalado despues de
// que arranco. Por eso tambien se miran las rutas de instalacion conocidas.
if (!WIN) {
  const extra = ['.local/bin', '.local/share/mise/shims', '.cargo/bin'].map((d) => join(homedir(), d));
  process.env.PATH = [...extra, process.env.PATH].join(delimiter);
}

const LOCAL = process.env.LOCALAPPDATA || '';
const WINGET_LINKS = join(LOCAL, 'Microsoft', 'WinGet', 'Links');
const WINGET_PKGS = join(LOCAL, 'Microsoft', 'WinGet', 'Packages');

// Nombre en el PATH y, en Windows, rutas donde lo deja su instalador.
const CANDIDATES = [
  {
    name: 'btop',
    win: [
      join(WINGET_LINKS, 'btop.exe'),
      join(WINGET_PKGS, 'aristocratos.btop4win_Microsoft.Winget.Source_8wekyb3d8bbwe', 'btop4win', 'btop4win.exe'),
    ],
  },
  { name: 'btop4win', win: [] },
  {
    name: 'btm',
    win: [join(process.env.ProgramFiles || 'C:\\Program Files', 'bottom', 'bin', 'btm.exe')],
  },
  { name: 'htop', win: [] },
];

function onPath(name) {
  const exts = WIN ? (process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';') : [''];
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const path = join(dir, name + ext.toLowerCase());
      if (existsSync(path)) return path;
    }
  }
  return null;
}

function find() {
  if (process.env.HERDR_MONITOR_CMD) return process.env.HERDR_MONITOR_CMD;
  for (const c of CANDIDATES) {
    const known = WIN ? c.win.find((p) => existsSync(p)) : null;
    const path = known || onPath(c.name);
    if (path) return path;
  }
  return null;
}

const bin = find();
if (!bin) {
  console.error(
    WIN
      ? 'No hay monitor de procesos. Instala btop: winget install aristocratos.btop4win'
      : 'No hay monitor de procesos. Instala btop (sudo apt install btop o brew install btop).',
  );
  // Que el aviso se vea antes de que el pane se cierre.
  spawnSync(WIN ? 'pause' : 'read -r _', [], { stdio: 'inherit', shell: true });
  process.exit(1);
}
if (process.env.HERDR_MONITOR_DRYRUN) {
  console.log(bin);
  process.exit(0);
}
const r = spawnSync(bin, [], { stdio: 'inherit', windowsHide: false });
process.exit(r.status ?? 1);
