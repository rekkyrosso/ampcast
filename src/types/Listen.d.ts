import MediaItem from './MediaItem';

export interface ListenData {
    readonly sessionId: string;
    readonly endedAt: number; // unix
    readonly koitoScrobbledAt: number;
    readonly lastfmScrobbledAt: number;
    readonly librefmScrobbledAt: number;
    readonly listenbrainzScrobbledAt: number;
    readonly malojaScrobbledAt: number;
}

type Listen = MediaItem & ListenData;

export default Listen;
