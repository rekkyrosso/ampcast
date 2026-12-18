import {WritableDeep} from 'type-fest';
import {ListenData} from 'types/Listen';
import MediaItem from 'types/MediaItem';
import PlaylistItem from 'types/PlaylistItem';
import UserData from 'types/UserData';

type TransientData = Pick<
    PlaylistItem,
    'lookupStatus' | 'startTime' | 'playlistItemId' | 'isFavoriteStation' | 'nanoId'
>;

export const userDataKeys: (keyof UserData | keyof ListenData | keyof TransientData)[] = [
    'rating',
    'globalLikes',
    'globalRating',
    'playCount',
    'globalPlayCount',
    'inLibrary',
    'isBookmarked',
    'isPinned',
    'lastfmScrobbledAt',
    'listenbrainzScrobbledAt',
    'sonosphereScrobbledAt',
    'sessionId',
    'lookupStatus',
    'startTime',
    'endedAt',
    'playlistItemId',
    'isFavoriteStation',
    'nanoId',
];

export function removeUserData<T extends Partial<MediaItem>>(item: T): Subtract<T, UserData> {
    const keys = Object.keys(item) as (keyof T)[];
    const result = keys.reduce(
        (result, key) => {
            if (!userDataKeys.includes(key as any)) {
                (result as any)[key] = item[key];
            }
            return result;
        },
        {} as unknown as WritableDeep<MediaItem>
    );
    if (result.plex) {
        delete result.plex.playQueueItemID;
    }
    return result as Subtract<T, UserData>;
}
