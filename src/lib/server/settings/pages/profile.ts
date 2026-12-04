import type { SettingsActions, SettingsEvent } from '../event';
import type { Db } from '$lib/server/db/client';
import { removeProfileAvatar, updateProfile, uploadProfileAvatar } from '../profile-actions';
import { ensureProfile } from '$lib/server/repos/profiles';
import { deleteAccountAction } from '$lib/server/account/account-server';

type Names = { firstName: string; lastName: string };

function splitName(full: string | null | undefined): Names {
  const parts = (full ?? '').trim().split(/\s+/).filter(Boolean);

  return { firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') };
}

const chosenNames = (profile: { firstName: string | null; lastName: string | null; name: string | null }): Names =>
  profile.firstName || profile.lastName ? { firstName: profile.firstName ?? '', lastName: profile.lastName ?? '' } : splitName(profile.name);

export const load = async ({ locals }: SettingsEvent) => {
  const { user } = await locals.safeGetSession();
  if (!user) {
    return { firstName: '', lastName: '', email: null, avatarUrl: null, hasCustomAvatar: false };
  }

  const profile = await ensureProfile(locals.supabase as Db, user);

  return {
    ...chosenNames(profile),
    email: profile.email,
    avatarUrl: profile.picture,
    hasCustomAvatar: profile.uploadedAvatarUrl !== null
  };
};

export const actions: SettingsActions = {
  updateProfile,
  uploadProfileAvatar,
  removeProfileAvatar,
  deleteAccount: deleteAccountAction
};
