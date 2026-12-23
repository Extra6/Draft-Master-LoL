/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias de desktop/src/shortcuts.ts (T5) con registro simulado.
 * Verifica: todos ok, uno ocupado, todos ocupados, excepción al registrar, unregister al cerrar y allowlist.
 */

import assert from 'node:assert/strict';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_ALTERNATIVES,
  formatShortcutLabel,
  isAllowedShortcut,
  normalizeShortcuts,
  registerShortcuts,
  unregisterAllShortcuts,
  type ShortcutRegistry,
} from '../desktop/src/shortcuts';

function mockRegistry(busy: Set<string>, throwOn = new Set<string>()): ShortcutRegistry & { registered: string[]; unregistered: number } {
  const reg = {
    registered: [] as string[],
    unregistered: 0,
    register(combo: string, _cb: () => void) {
      if (throwOn.has(combo)) throw new Error('shortcut crash');
      if (busy.has(combo)) return false;
      reg.registered.push(combo);
      return true;
    },
    unregisterAll() {
      reg.unregistered++;
      reg.registered.length = 0;
    },
  };
  return reg;
}

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

const WANTED = [
  { id: 'toggle' as const, accelerator: DEFAULT_SHORTCUTS.toggle, handler: () => {} },
  { id: 'clickThrough' as const, accelerator: DEFAULT_SHORTCUTS.clickThrough, handler: () => {} },
];

check('todos ok: registra ambos atajos y failed queda vacío', () => {
  const reg = mockRegistry(new Set());
  const res = registerShortcuts(reg, WANTED);
  assert.equal(res.ok.length, 2);
  assert.equal(res.failed.length, 0);
  assert.deepEqual(reg.registered, [DEFAULT_SHORTCUTS.toggle, DEFAULT_SHORTCUTS.clickThrough]);
});

check('uno ocupado: informa el fallo exacto y mantiene el otro activo', () => {
  const reg = mockRegistry(new Set([DEFAULT_SHORTCUTS.toggle]));
  const res = registerShortcuts(reg, WANTED);
  assert.deepEqual(res.ok.map((x) => x.id), ['clickThrough']);
  assert.deepEqual(res.failed.map((x) => [x.id, x.accelerator, x.reason]), [['toggle', DEFAULT_SHORTCUTS.toggle, 'in_use']]);
  assert.deepEqual(reg.registered, [DEFAULT_SHORTCUTS.clickThrough]);
});

check('todos ocupados: devuelve ambos en failed sin lanzar', () => {
  const reg = mockRegistry(new Set([DEFAULT_SHORTCUTS.toggle, DEFAULT_SHORTCUTS.clickThrough]));
  const res = registerShortcuts(reg, WANTED);
  assert.equal(res.ok.length, 0);
  assert.equal(res.failed.length, 2);
});

check('register que lanza excepción se trata como fallo seguro', () => {
  const reg = mockRegistry(new Set(), new Set([DEFAULT_SHORTCUTS.clickThrough]));
  const res = registerShortcuts(reg, WANTED);
  assert.deepEqual(res.ok.map((x) => x.id), ['toggle']);
  assert.deepEqual(res.failed.map((x) => [x.id, x.reason]), [['clickThrough', 'error']]);
});

check('unregisterAllShortcuts se llama limpiamente al salir y tolera errores', () => {
  const reg = mockRegistry(new Set());
  registerShortcuts(reg, WANTED);
  unregisterAllShortcuts(reg);
  assert.equal(reg.unregistered, 1);
  assert.equal(reg.registered.length, 0);

  const throwing: ShortcutRegistry = {
    register: () => false,
    unregisterAll: () => { throw new Error('already disposed'); },
  };
  assert.doesNotThrow(() => unregisterAllShortcuts(throwing));
});

check('normalizeShortcuts aplica allowlist fija', () => {
  assert.equal(isAllowedShortcut('toggle', SHORTCUT_ALTERNATIVES.toggle[1]), true);
  assert.equal(isAllowedShortcut('toggle', 'CmdOrCtrl+Alt+Delete'), false);
  const bad = normalizeShortcuts({ toggle: 'Invalid+Combo', clickThrough: SHORTCUT_ALTERNATIVES.clickThrough[1] });
  assert.equal(bad.toggle, DEFAULT_SHORTCUTS.toggle);
  assert.equal(bad.clickThrough, SHORTCUT_ALTERNATIVES.clickThrough[1]);
  assert.equal(formatShortcutLabel('CommandOrControl+Shift+O'), 'Ctrl+Shift+O');
});

console.log(`\ntest_shortcuts: ${passed}/${passed} checks passed.`);
