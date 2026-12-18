export type PublicMediaServiceId =
    | 'apple'
    | 'bandcamp'
    | 'internet-radio'
    | 'mixcloud'
    | 'soundcloud'
    | 'spotify'
    | 'tidal'
    | 'youtube';

export type PersonalMediaServiceId =
    | 'airsonic'
    | 'ampache'
    | 'emby'
    | 'gonic'
    | 'ibroadcast'
    | 'jellyfin'
    | 'navidrome'
    | 'plex'
    | 'subsonic';

export type ScrobblerId = 'lastfm' | 'listenbrainz' | 'sonosphere';

export type DataServiceId = 'localdb' | ScrobblerId;

type MediaServiceId = PublicMediaServiceId | PersonalMediaServiceId | DataServiceId;

export default MediaServiceId;
