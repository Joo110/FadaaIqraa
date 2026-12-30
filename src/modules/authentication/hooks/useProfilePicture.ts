import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { authService } from '../services/authService';
import { sessionStore } from '../store/sessionStore';
import type { AvatarLimits, CurrentUser, UploadAvatarInput } from '../types/auth.types';

export const profilePictureKeys = {
  limits: ['me', 'avatar-limits'] as const,
};

export interface ProfilePictureUploader {
  limits: AvatarLimits | undefined;
  send: (input: UploadAvatarInput) => Promise<string>;
}

/**
 * The signed-in user's own profile picture: uploading one and taking it away. Both are saved by the server at once,
 * unlike the other fields of the profile, which wait for the form; `onSaved` receives the profile as it is afterwards.
 */
export function useProfilePicture(removedMessage: string, onSaved: (user: CurrentUser) => void) {
  const limits = useQuery({
    queryKey: profilePictureKeys.limits,
    queryFn: ({ signal }) => authService.avatarLimits(signal),
    staleTime: 10 * 60_000,
  });

  const uploader = useMemo<ProfilePictureUploader>(
    () => ({
      limits: limits.data,
      send: async (input) => {
        const user = await authService.uploadAvatar(input);

        sessionStore.updateUser(user);
        onSaved(user);

        return user.avatarUrl ?? '';
      },
    }),
    [limits.data, onSaved],
  );

  const removal = useApiMutation<CurrentUser, void>({
    mutationFn: () => authService.removeAvatar(),
    successMessage: removedMessage,
    onSuccess: (user) => {
      sessionStore.updateUser(user);
      onSaved(user);
    },
  });

  return { uploader, remove: () => removal.mutate(), removing: removal.isPending };
}
