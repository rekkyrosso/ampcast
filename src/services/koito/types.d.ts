declare namespace Koito {
    interface ArtistInfo {
        readonly id: number;
        readonly name: string;
    }

    interface ListenData {
        readonly musicbrainz_id: string | null;
        readonly listen_count: number;
        readonly time_listened: number;
        readonly first_listen: number;
        readonly all_time_rank: number;
    }

    interface Artist extends ListenData {
        readonly id: number;
        readonly name: string;
        readonly image: Image;
        readonly aliases: readonly sting[];
    }

    interface Album extends ListenData {
        readonly id: number;
        readonly title: string;
        readonly image: Image;
        readonly artists: readonly ArtistInfo[] | null;
        readonly is_various_artists: boolean;
    }

    interface Track extends ListenData {
        readonly id: number;
        readonly title: string;
        readonly image: Image;
        readonly artists: readonly ArtistInfo[] | null;
        readonly album_id: number;
        readonly duration: number;
    }

    interface Listen {
        readonly time: string;
        readonly track: {
            readonly id: number;
            readonly artists: readonly ArtistInfo[];
            readonly title: string;
            readonly image: Image;
        };
        readonly small: string;
        readonly xl: string;
        readonly xs: string;
    }

    interface NowPlaying {
        readonly currently_playing: boolean;
        readonly track: Track;
    }

    interface Image {
        readonly large: string;
        readonly medium: string;
        readonly small: string;
        readonly xl: string;
        readonly xs: string;
    }

    interface ChartEntry {
        readonly rank: number;
        readonly item: Artist | Album | Track;
    }

    type MediaObject = Artist | Album | Track | Listen | NowPlaying | ChartEntry;

    interface Page<T extends MediaObject = MediaObject> {
        readonly current_page: number;
        readonly has_next_page: boolean;
        readonly items: readonly T[];
        readonly items_per_page: number;
        readonly total_record_count: number;
    }
}
