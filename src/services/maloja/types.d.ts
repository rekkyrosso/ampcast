declare namespace Maloja {
    interface Album {
        readonly albumtitle: string;
        readonly artists?: readonly string[];
    }

    interface AlbumChartEntry {
        readonly album_id: number;
        readonly rank: number;
        readonly scrobbles: number;
        readonly album: Album;
    }

    interface AlbumInfo {
        readonly id: number;
        readonly scrobbles: number;
        readonly album: Album;
    }

    type Artist = string;

    interface ArtistChartEntry {
        readonly artist_id: number;
        readonly rank: number;
        readonly scrobbles: number;
        readonly artist: Artist;
    }

    interface ArtistInfo {
        readonly id: number;
        readonly scrobbles: number;
        readonly artist: Artist;
        readonly isalbumartist: boolean;
    }

    interface Track {
        readonly title: string;
        readonly artists: readonly string[];
        readonly album?: Album;
        readonly length: number | null; // Duration.
    }

    interface TrackInfo {
        readonly id: number;
        readonly scrobbles: number;
        readonly track: Track;
    }

    interface TrackChartEntry {
        readonly track_id: number;
        readonly rank: number;
        readonly scrobbles: number;
        readonly track: Track;
    }

    interface Scrobble {
        readonly duration: number | null; // Amount of time the track was played.
        readonly time: number;
        readonly track: Track;
    }

    interface ScrobbleParams {
        artist?: string;
        artists?: readonly string[];
        title: string;
        album?: string;
        albumartists?: readonly string[];
        time: number;
        duration?: number;
        length?: number;
        nofix?: boolean;
    }

    interface ServerInfo {
        readonly name: 'Generic Maloja User';
        readonly version: readonly [string,string,string];
        readonly versionstring: string;
        readonly db_status: {
            readonly healthy: boolean;
            readonly rebuildinprogress: boolean;
            readonly complete: boolean;
        };
    }

    interface Page<T extends MediaObject = MediaObject> {
        readonly list: readonly T[];
    }

    type ChartEntry = ArtistChartEntry | AlbumChartEntry | TrackChartEntry;

    type MediaObject = Artist | Album | Track | Scrobble | ChartEntry;

    type Scrobbles = Page<Scrobble>;
}
