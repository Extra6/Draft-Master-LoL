import { useRosterHistorySync } from './useRosterHistorySync';

/** Sin interfaz: con la web abierta, el historial del roster se mantiene al día solo. */
export default function RosterHistoryBackground() {
  useRosterHistorySync(true);
  return null;
}
