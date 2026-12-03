/**
 * Pruebas unitarias de `useCloudSync`:
 *  - Hidratación inicial (/api/capabilities + /api/auth/me + /api/workspace) y disparador de MigrationModal
 *  - Guardado debounced de workspace y recuperación ante WORKSPACE_REVISION_CONFLICT (HTTP 409)
 *  - Exposición explícita de cloudSyncError ante fallo de red/HTTP y recuperación vía retryCloudSync()
 */
import { JSDOM } from 'jsdom';
import type { AuthUser, IntegrationCapabilities, TeamPrepWorkspaceState } from '../src/teamPrep/types';
import type { CloudWorkspaceBundle } from '../src/services/authClient';
import type { AccountModalInitialTab } from '../src/components/auth/AccountModal';
import type { SavedComposition, TacticalDecisionRecord, UserSettings } from '../src/types';
import { createInitialWorkspaceState } from '../src/teamPrep/storage';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

async function run() {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/' });
  const g = globalThis as Record<string, unknown>;
  g.window = dom.window;
  g.document = dom.window.document;
  g.localStorage = dom.window.localStorage;
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const caps: IntegrationCapabilities = {
    googleOAuthConfigured: false,
    riotApiConfigured: true,
    riotRsoConfigured: false,
    databaseConfigured: true,
    databaseMode: 'POSTGRESQL',
    emailDeliveryConfigured: false,
    roflBinaryParserConfigured: false,
    workspaceStorageMode: 'CLOUD_POSTGRES',
  };

  const mockUser: AuthUser = {
    id: 'user-1',
    username: 'coach_las',
    email: 'coach@team.gg',
    emailVerified: true,
    displayName: 'Coach',
    preferredRole: 'MID',
    hasPassword: true,
    providers: [{ provider: 'password', providerSubject: 'coach_las', linkedAt: '2026-11-01T00:00:00Z' }],
    claimedRiotAccounts: [],
    settings: {
      preferredRoles: ['MID'],
      comfortChampions: ['Ahri'],
      autoBanChampions: ['Zed'],
    },
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  };

  const cloudWs = createInitialWorkspaceState();
  cloudWs.teams[0].name = 'Equipo Nube';

  const makeBundle = (revision: number, hasMeaningful = true): CloudWorkspaceBundle => ({
    workspace: cloudWs,
    tacticalHistory: [],
    savedCompositions: [],
    autonomousOfflineMode: false,
    revision,
    updatedAt: `2026-12-01T00:0${revision}:00.000Z`,
    hasMeaningfulCloudData: hasMeaningful,
  });

  let putWorkspaceMode: 'OK' | 'CONFLICT' | 'ERROR' = 'OK';
  let putCalls = 0;
  let lastPutExpectedRevision: number | undefined;
  let loginBundleMode: 'OK' | 'ERROR' = 'OK';

  g.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method || 'GET').toUpperCase();

    if (url.endsWith('/api/capabilities')) {
      return new Response(JSON.stringify(caps), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.endsWith('/api/auth/me')) {
      return new Response(JSON.stringify({ authenticated: true, user: mockUser }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/api/workspace') && method === 'GET') {
      if (loginBundleMode === 'ERROR') {
        return new Response(JSON.stringify({ error: 'DB down', code: 'DB_ERROR' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(makeBundle(3, false)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/api/workspace') && method === 'PUT') {
      putCalls += 1;
      const body = init?.body ? (JSON.parse(String(init.body)) as { expectedRevision?: number }) : {};
      lastPutExpectedRevision = body.expectedRevision;

      if (putWorkspaceMode === 'CONFLICT') {
        return new Response(
          JSON.stringify({
            error: 'Conflicto de revisión',
            code: 'WORKSPACE_REVISION_CONFLICT',
            cloudBundle: makeBundle(7, true),
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (putWorkspaceMode === 'ERROR') {
        return new Response(JSON.stringify({ error: 'Servidor temporalmente caído', code: 'SERVER_ERR' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const nextRev = putCalls === 1 ? 4 : 8;
      return new Response(JSON.stringify(makeBundle(nextRev, true)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/api/user/state') && method === 'PUT') {
      return new Response(JSON.stringify(makeBundle(4, true)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/api/auth/profile') && method === 'PATCH') {
      return new Response(JSON.stringify({ user: mockUser, verificationEmailSent: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  const React = (await import('react')).default;
  const { act, useState } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { useCloudSync } = await import('../src/hooks/useCloudSync');

  const initialLocalHistory: TacticalDecisionRecord[] = [
    {
      id: 'rec-local-1',
      timestamp: '2026-12-01T00:00:00Z',
      turnIndex: 6,
      decisionType: 'PICK',
      side: 'BLUE',
      championId: 'Ahri',
      score: 82,
      verdict: 'EXCELLENT',
      strategicConcept: 'Prioridad medio',
      missedBlindspot: 'Ninguno',
      boardStateSnapshot: { bluePicks: [], redPicks: [], blueBans: [], redBans: [], turnIndex: 6 },
    },
  ];

  interface ObservedState {
    authUser: AuthUser | null;
    cloudRevision: number | null;
    migrationState: { isOpen: boolean; cloudBundle: CloudWorkspaceBundle } | null;
    authBanner: string | null;
    userSettings: UserSettings;
    teamPrepWorkspace: TeamPrepWorkspaceState;
    setTeamPrepWorkspace: (v: TeamPrepWorkspaceState) => void;
    setMigrationState: (v: { isOpen: boolean; cloudBundle: CloudWorkspaceBundle } | null) => void;
    syncApi: ReturnType<typeof useCloudSync>;
  }

  let observed: ObservedState | null = null;

  function CloudHarness() {
    const [authUser, setAuthUser] = useState(null as AuthUser | null);
    const [capabilities, setCapabilities] = useState({
      googleOAuthConfigured: false,
      riotApiConfigured: true,
      riotRsoConfigured: false,
      databaseConfigured: false,
      databaseMode: 'UNCONFIGURED',
      emailDeliveryConfigured: false,
      roflBinaryParserConfigured: false,
      workspaceStorageMode: 'LOCAL_BROWSER_STORAGE',
    } as IntegrationCapabilities);
    const [cloudRevision, setCloudRevision] = useState(null as number | null);
    const [, setCloudUpdatedAt] = useState(null as string | null);
    const [migrationState, setMigrationState] = useState(
      null as { isOpen: boolean; cloudBundle: CloudWorkspaceBundle } | null
    );
    const [authBanner, setAuthBanner] = useState(null as string | null);
    const [, setInitialResetToken] = useState('');
    const [, setAccountModalTab] = useState('LOGIN' as AccountModalInitialTab);
    const [, setShowAccountModal] = useState(false);
    const [teamPrepWorkspace, setTeamPrepWorkspace] = useState(
      () => createInitialWorkspaceState()
    );
    const [tacticalHistory, setTacticalHistory] = useState(initialLocalHistory);
    const [savedCompositions, setSavedCompositions] = useState([] as SavedComposition[]);
    const [offlineMode, setOfflineMode] = useState(false);
    const [userSettings, setUserSettings] = useState({
      preferredRoles: [],
      comfortChampions: [],
      autoBanChampions: [],
    } as UserSettings);

    const syncApi = useCloudSync({
      authUser,
      setAuthUser,
      capabilities,
      setCapabilities,
      cloudRevision,
      setCloudRevision,
      setCloudUpdatedAt,
      migrationState,
      setMigrationState,
      setAuthBanner,
      setInitialResetToken,
      setAccountModalTab,
      setShowAccountModal,
      teamPrepWorkspace,
      setTeamPrepWorkspace,
      tacticalHistory,
      setTacticalHistory,
      savedCompositions,
      setSavedCompositions,
      offlineMode,
      setOfflineMode,
      userSettings,
      setUserSettings,
    });

    observed = {
      authUser,
      cloudRevision,
      migrationState,
      authBanner,
      userSettings,
      teamPrepWorkspace,
      setTeamPrepWorkspace,
      setMigrationState,
      syncApi,
    };
    return null;
  }

  const root = createRoot(document.getElementById('root')!);
  const settle = async (ms: number) => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, ms));
    });
  };

  await act(async () => {
    root.render(React.createElement(CloudHarness));
  });
  await settle(80);

  ok(observed!.authUser?.username === 'coach_las', 'bootstrapAuth hidrata authUser desde /api/auth/me');
  ok(
    observed!.userSettings.preferredRoles[0] === 'MID',
    'Hidrata userSettings del usuario autenticado'
  );
  ok(
    observed!.migrationState?.isOpen === true && observed!.cloudRevision === 3,
    'Abre MigrationModal cuando la nube está vacía (!hasMeaningfulCloudData) y hay datos locales'
  );

  // Cerrar migración aplicando el bundle en la nube y disparar guardado debounced normal
  await act(async () => {
    observed!.syncApi.applyCloudBundle(observed!.migrationState!.cloudBundle);
    observed!.setMigrationState(null);
  });
  await settle(20);

  const editedWs1: TeamPrepWorkspaceState = {
    ...observed!.teamPrepWorkspace,
    teams: observed!.teamPrepWorkspace.teams.map((t, idx) =>
      idx === 0 ? { ...t, notes: 'Nota edición 1' } : t
    ),
  };
  await act(async () => {
    observed!.setTeamPrepWorkspace(editedWs1);
  });
  await settle(1050);

  ok(
    putCalls >= 1 && lastPutExpectedRevision === 3 && observed!.cloudRevision === 4,
    'Guardado debounced de workspace envía expectedRevision=3 y actualiza revisión a 4'
  );

  // Simular conflicto HTTP 409 (WORKSPACE_REVISION_CONFLICT)
  putWorkspaceMode = 'CONFLICT';
  const editedWs2: TeamPrepWorkspaceState = {
    ...observed!.teamPrepWorkspace,
    teams: observed!.teamPrepWorkspace.teams.map((t, idx) =>
      idx === 0 ? { ...t, notes: 'Nota conflicto 409' } : t
    ),
  };
  await act(async () => {
    observed!.setTeamPrepWorkspace(editedWs2);
  });
  await settle(1050);

  ok(
    observed!.cloudRevision === 7 &&
      observed!.syncApi.cloudSyncError === null &&
      (observed!.authBanner || '').includes('otra sesión'),
    'WORKSPACE_REVISION_CONFLICT recarga el bundle del servidor (rev 7) y muestra aviso en authBanner sin error bloqueante'
  );

  // Simular error HTTP 500 -> cloudSyncError visible -> retryCloudSync lo recupera
  putWorkspaceMode = 'ERROR';
  const editedWs3: TeamPrepWorkspaceState = {
    ...observed!.teamPrepWorkspace,
    teams: observed!.teamPrepWorkspace.teams.map((t, idx) =>
      idx === 0 ? { ...t, notes: 'Nota error 500' } : t
    ),
  };
  await act(async () => {
    observed!.setTeamPrepWorkspace(editedWs3);
  });
  await settle(1050);

  ok(
    typeof observed!.syncApi.cloudSyncError === 'string' &&
      observed!.syncApi.cloudSyncError.includes('No se pudo guardar Team Prep en la nube'),
    'Ante error HTTP 500, useCloudSync expone cloudSyncError explícito en español'
  );

  putWorkspaceMode = 'OK';
  await act(async () => {
    observed!.syncApi.retryCloudSync();
  });
  await settle(1050);

  ok(
    observed!.syncApi.cloudSyncError === null && observed!.cloudRevision === 8,
    'retryCloudSync reintenta la sincronización, limpia cloudSyncError y actualiza la revisión'
  );

  // Simular fallo al hidratar workspace inmediatamente tras login
  loginBundleMode = 'ERROR';
  await act(async () => {
    await observed!.syncApi.hydrateCloudAfterLogin(mockUser);
  });
  ok(
    typeof observed!.syncApi.cloudSyncError === 'string' &&
      observed!.syncApi.cloudSyncError.includes('No se pudo sincronizar la nube al iniciar sesión'),
    'hydrateCloudAfterLogin expone error legible si falla /api/workspace tras login'
  );
  await act(async () => {
    observed!.syncApi.clearCloudSyncError();
  });
  ok(observed!.syncApi.cloudSyncError === null, 'clearCloudSyncError limpia el mensaje de error');

  await act(async () => {
    root.unmount();
  });
}

run()
  .catch((err: unknown) => {
    console.error(err);
    ok(false, `test_use_cloud_sync sin excepciones: ${err instanceof Error ? err.message : String(err)}`);
  })
  .finally(() => {
    console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
    process.exit(failed ? 1 : 0);
  });
