import {Subject, distinctUntilChanged, of, switchMap} from 'rxjs';
import {nanoid} from 'nanoid';
import {HlsConfig} from 'hls.js';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import PlaybackType from 'types/PlaybackType';
import PlaylistItem from 'types/PlaylistItem';
import Thumbnail from 'types/Thumbnail';
import {groupBy} from 'utils';
import {addMetadataToRadioTrack, dispatchMetadataChanges} from 'services/metadata';
import HLSPlayer from './HLSPlayer';

type TAG = string;

interface ID3Tag {
    readonly key: TAG;
    readonly info: string;
    readonly data: string;
}

interface HLSMetadata {
    readonly key: string;
    readonly title: string;
    readonly tags: Record<TAG, readonly ID3Tag[]>;
}

export class HLSMetadataPlayer extends HLSPlayer {
    protected config: Partial<HlsConfig> = {enableID3MetadataCues: true};
    private readonly metadata$ = new Subject<HLSMetadata | undefined>();
    private currentStationName = '';

    constructor() {
        super(MediaType.Audio, 'hls-metadata');

        this.observeItem().subscribe(() => (this.currentStationName = ''));

        this.element.textTracks.addEventListener('addtrack', (event) => {
            event.track?.addEventListener('cuechange', () => {
                const tracks = [...this.element.textTracks];
                const track = tracks.find(
                    (track) => track.kind === 'metadata' && track.label === 'id3'
                );
                if (track?.activeCues) {
                    const data = [];
                    for (const cue of track.activeCues) {
                        data.push((cue as any).value);
                    }
                    const tags = groupBy<any, string>(data, 'key');
                    const title = tags.TIT2?.[0].data || '';
                    if (title) {
                        const artist = tags.TPE1?.[0].data || '';
                        const key = artist ? `${artist} - ${title}` : title;
                        const metadata = {key, title, tags};
                        this.metadata$.next(metadata);
                    } else {
                        this.metadata$.next(undefined);
                    }
                }
            });
        });
    }

    canPlay(item: MediaItem): boolean {
        return super.canPlay(item) && item.playbackType === PlaybackType.HLSMetadata;
    }

    protected watchNowPlaying(): void {
        this.metadata$
            .pipe(
                distinctUntilChanged((a, b) => a?.key === b?.key),
                switchMap((metadata) =>
                    metadata ? this.createNowPlayingItem(metadata) : of(undefined)
                )
            )
            .subscribe(this.nowPlaying$);
    }

    private async createNowPlayingItem(metadata: HLSMetadata): Promise<PlaylistItem | undefined> {
        if (__dev__) {
            this.logger.info('onMetadata', metadata);
        }
        try {
            const station = this.item;
            if (!station) {
                return;
            }
            const id3 = this.createId3TagReader(metadata);
            const artist = id3('TPE1');
            const stationName = id3('TRSN');
            const item = await addMetadataToRadioTrack<PlaylistItem>(
                {
                    id: nanoid(),
                    src: `internet-radio:track:${metadata.key}`,
                    itemType: ItemType.Media,
                    mediaType: MediaType.Audio,
                    linearType: LinearType.MusicTrack,
                    title: metadata.title,
                    description: id3('TIT3'),
                    album: id3('ALB'),
                    artists: artist ? [artist] : undefined,
                    stationName:
                        station.linearType === LinearType.Station ? station.title : stationName,
                    stationSrc: station.src,
                    duration: Number(id3('TLEN')) / 1000 || 0,
                    playedAt: 0,
                    year: Number(id3('TORY')) || undefined,
                    badge: id3('TFLT'),
                    bitRate: Number(id3('TXXX', 'adr')) || undefined,
                    isrc: id3('TSRC'),
                    externalUrl: id3('WORS'),
                },
                station
            );
            if (stationName && stationName !== this.currentStationName) {
                this.currentStationName = stationName;
                this.updateStationMetadata(stationName, metadata, station);
            }
            if (item.thumbnails === station.thumbnails) {
                const thumbnails = this.createThumbnails(metadata.tags.WXXX) || station.thumbnails;
                if (thumbnails) {
                    return {...item, thumbnails};
                }
            }
            return item;
        } catch (err) {
            this.logger.error(err);
        }
    }

    private createThumbnails(
        tags: readonly ID3Tag[] | undefined
    ): readonly Thumbnail[] | undefined {
        const thumbnails = tags
            ?.filter((tag) => tag.info.startsWith('artworkURL_'))
            .map((tag) => {
                const width = Number(tag.info.replace(/^artworkURL_(\d+).*$/, '$1')) || 0;
                return {url: tag.data, width, height: width};
            })
            .filter((thumbnail) => thumbnail.width > 0);
        return thumbnails?.length ? thumbnails : undefined;
    }

    private updateStationMetadata(
        stationName: string,
        metadata: HLSMetadata,
        station: MediaItem
    ): void {
        if (station.linearType) {
            // It already knows it's a station.
            return;
        }
        const id3 = this.createId3TagReader(metadata);
        dispatchMetadataChanges<MediaItem>({
            match: (item) => item.src === station.src,
            values: {
                title: stationName,
                linearType: LinearType.Station,
                description: id3('TRSO'),
                badge: id3('TFLT'),
                bitRate: Number(id3('TXXX', 'adr')) || undefined,
                externalUrl: id3('WORS'),
            },
        });
    }

    private createId3TagReader(
        metadata: HLSMetadata
    ): (key: string, info?: string) => string | undefined {
        return (key, info) => {
            const tags = metadata.tags[key];
            return (info ? tags?.find((tag) => tag.info === info) : tags?.[0])?.data;
        };
    }
}

export default new HLSMetadataPlayer();
