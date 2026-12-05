import React, { lazy, Suspense } from "react";
import type { AccountModalInitialTab } from "./AccountModal";
import { migrateLocalWorkspaceToCloud } from "../../services/authClient";
import type { CloudWorkspaceBundle } from "../../services/authClient";
import type { AuthUser, IntegrationCapabilities, TeamPrepWorkspaceState } from "../../teamPrep/types";
import type { TacticalDecisionRecord, SavedComposition } from "../../types";

const AccountModal = lazy(() => import("./AccountModal"));
const MigrationModal = lazy(() => import("./MigrationModal"));

interface AuthModalsHostProps {
  showAccountModal: boolean;
  onCloseAccount: () => void;
  authUser: AuthUser | null;
  capabilities: IntegrationCapabilities;
  accountModalTab: AccountModalInitialTab;
  initialResetToken: string | null;
  cloudRevision: number | null;
  cloudUpdatedAt: string | null;
  onAuthenticated: React.ComponentProps<typeof AccountModal>["onAuthenticated"];
  onUserUpdated: (user: AuthUser) => void;
  onLoggedOut: () => void;
  migrationState: { isOpen: boolean; cloudBundle: CloudWorkspaceBundle } | null;
  teamPrepWorkspace: TeamPrepWorkspaceState;
  tacticalHistory: TacticalDecisionRecord[];
  savedCompositions: SavedComposition[];
  offlineMode: boolean;
  onMigrated: (bundle: CloudWorkspaceBundle) => void;
}

/** Modales de cuenta (login/perfil) y de migración local→nube. Cargan de forma diferida. */
export default function AuthModalsHost(p: AuthModalsHostProps) {
  const { migrationState } = p;
  return (
    <>
      {p.showAccountModal && (
        <Suspense fallback={null}>
          <AccountModal
            isOpen={p.showAccountModal}
            onClose={p.onCloseAccount}
            user={p.authUser}
            capabilities={p.capabilities}
            initialTab={p.accountModalTab}
            initialResetToken={p.initialResetToken}
            cloudRevision={p.cloudRevision}
            cloudUpdatedAt={p.cloudUpdatedAt}
            onAuthenticated={p.onAuthenticated}
            onUserUpdated={p.onUserUpdated}
            onLoggedOut={p.onLoggedOut}
          />
        </Suspense>
      )}

      {migrationState && (
        <Suspense fallback={null}>
          <MigrationModal
            isOpen={migrationState.isOpen}
            localWorkspace={p.teamPrepWorkspace}
            localTacticalCount={p.tacticalHistory.length}
            localCompositionsCount={p.savedCompositions.length}
            cloudWorkspace={migrationState.cloudBundle.workspace}
            cloudTacticalCount={migrationState.cloudBundle.tacticalHistory.length}
            cloudCompositionsCount={migrationState.cloudBundle.savedCompositions.length}
            hasMeaningfulCloudData={migrationState.cloudBundle.hasMeaningfulCloudData}
            onChooseStrategy={async (strategy) => {
              const bundle = await migrateLocalWorkspaceToCloud({
                strategy,
                workspace: p.teamPrepWorkspace,
                tacticalHistory: p.tacticalHistory,
                savedCompositions: p.savedCompositions,
                autonomousOfflineMode: p.offlineMode,
              });
              p.onMigrated(bundle);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
