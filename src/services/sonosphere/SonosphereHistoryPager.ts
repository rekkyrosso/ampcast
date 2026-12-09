import ItemType from 'types/ItemType';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import {Page, PagerConfig} from 'types/Pager';
import SequentialPager from 'services/pagers/SequentialPager';
import sonosphereApi from './sonosphereApi';

export default class SonosphereHistoryPager extends SequentialPager<MediaItem> {
    static maxPageSize = 100;

    constructor(
        params?: ListenBrainz.User.ListensParams,
        options?: Partial<PagerConfig<MediaItem>>
    ) {
        let nextPageParams: Record<string, string | number> | undefined = undefined;

        super(
            async (count: number): Promise<Page<MediaItem>> => {
                try {
                    const {payload} = await sonosphereApi.getListens({
                        ...params,
                        count,
                        ...nextPageParams,
                    });
                    const listens = payload.listens;
                    const items = listens.map((item) => this.createItem(item));
                    const atEnd = items.length < count;
                    nextPageParams = atEnd ? undefined : {max_ts: listens.at(-1)!.listened_at - 1};
                    return {items, atEnd};
                } catch (err) {
                    if (this.isNoContentError(err)) {
                        return {items: [], atEnd: true};
                    }
                    throw err;
                }
            },
            {pageSize: SonosphereHistoryPager.maxPageSize, ...options}
        );
    }

    private createItem(item: ListenBrainz.Listen): MediaItem {
        const data = item.track_metadata;
        const {additional_info: info, mbid_mapping: mbids} = data;

        return {
            itemType: ItemType.Media,
            mediaType: MediaType.Audio,
            src: `sonosphere:listen:${item.listened_at}`,
            title: data.track_name,
            addedAt: item.inserted_at,
            artists: data.artist_name ? [data.artist_name] : undefined,
            albumArtists: info?.release_artist_name ? [info.release_artist_name] : undefined,
            album: data.release_name,
            duration:
                info?.duration || (info?.duration_ms ? Math.round(info.duration_ms / 1000) : 0),
            track: info?.tracknumber || info?.track_number,
            disc: info?.discnumber,
            isrc: info?.isrc,
            recording_mbid: mbids?.recording_mbid || info?.recording_mbid,
            recording_msid: item.recording_msid || undefined,
            release_mbid: mbids?.release_mbid || info?.release_mbid,
            artist_mbids: mbids?.artist_mbids || info?.artist_mbids,
            caa_mbid: mbids?.caa_release_mbid,
            playedAt: item.listened_at || 0,
        };
    }

    private isNoContentError(err: any): boolean {
        return err?.status === 204;
    }
}
