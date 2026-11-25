/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taxonomía de roles de equipo y matriz explícita de permisos (RBAC).
 */

import { TeamPermissions, TeamRole } from './types';

export const TEAM_ROLES: TeamRole[] = [
  'Owner',
  'Coach',
  'Assistant Coach',
  'Analyst',
  'Manager',
  'Player',
  'View Only',
];

export const STAFF_ROLES: Exclude<TeamRole, 'Player' | 'View Only'>[] = [
  'Owner',
  'Coach',
  'Assistant Coach',
  'Analyst',
  'Manager',
];

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  Owner: 'Owner',
  Coach: 'Coach',
  'Assistant Coach': 'Assistant Coach',
  Analyst: 'Analyst',
  Manager: 'Manager',
  Player: 'Player',
  'View Only': 'View Only',
};

export const TEAM_ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  Owner: 'Control total del equipo, miembros, permisos, roster, series y borrado.',
  Coach: 'Prepara series, edita pools, gestiona roster y lanza escenarios al Sandbox.',
  'Assistant Coach': 'Colabora en Draft Prep, scouting, pools e historial de scrims.',
  Analyst: 'Administra pools, scouting rival, historial, importaciones y estadísticas.',
  Manager: 'Coordina calendario, roster, invitaciones y logística de scrims/oficiales.',
  Player: 'Puede reclamar su ficha, mantener su propio pool y consultar la preparación.',
  'View Only': 'Lectura de preparación, pools, series y estadísticas sin edición.',
};

export const ROLE_PERMISSIONS: Record<TeamRole, TeamPermissions> = {
  Owner: {
    canManageTeamSettings: true,
    canManageMembersAndInvites: true,
    canEditRoster: true,
    canEditChampionPools: true,
    canEditDraftPrep: true,
    canManageMatches: true,
    canManageCalendar: true,
    canLaunchSandbox: true,
  },
  Coach: {
    canManageTeamSettings: false,
    canManageMembersAndInvites: true,
    canEditRoster: true,
    canEditChampionPools: true,
    canEditDraftPrep: true,
    canManageMatches: true,
    canManageCalendar: true,
    canLaunchSandbox: true,
  },
  'Assistant Coach': {
    canManageTeamSettings: false,
    canManageMembersAndInvites: false,
    canEditRoster: true,
    canEditChampionPools: true,
    canEditDraftPrep: true,
    canManageMatches: true,
    canManageCalendar: true,
    canLaunchSandbox: true,
  },
  Analyst: {
    canManageTeamSettings: false,
    canManageMembersAndInvites: false,
    canEditRoster: false,
    canEditChampionPools: true,
    canEditDraftPrep: true,
    canManageMatches: true,
    canManageCalendar: false,
    canLaunchSandbox: true,
  },
  Manager: {
    canManageTeamSettings: true,
    canManageMembersAndInvites: true,
    canEditRoster: true,
    canEditChampionPools: false,
    canEditDraftPrep: false,
    canManageMatches: true,
    canManageCalendar: true,
    canLaunchSandbox: true,
  },
  Player: {
    canManageTeamSettings: false,
    canManageMembersAndInvites: false,
    canEditRoster: false,
    canEditChampionPools: true,
    canEditDraftPrep: false,
    canManageMatches: false,
    canManageCalendar: false,
    canLaunchSandbox: true,
  },
  'View Only': {
    canManageTeamSettings: false,
    canManageMembersAndInvites: false,
    canEditRoster: false,
    canEditChampionPools: false,
    canEditDraftPrep: false,
    canManageMatches: false,
    canManageCalendar: false,
    canLaunchSandbox: true,
  },
};

export function getPermissionsForRole(role: TeamRole): TeamPermissions {
  return ROLE_PERMISSIONS[role];
}
