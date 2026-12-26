import type {Observable} from 'rxjs';
import {Except, SetOptional, SetRequired, Writable} from 'type-fest';
import Action from 'types/Action';
import CreatePlaylistOptions from 'types/CreatePlaylistOptions';
import FilterType from 'types/FilterType';
import ItemType from 'types/ItemType';
import LibraryAction from 'types/LibraryAction';
import LinearType from 'types/LinearType';
import Lyrics from 'types/Lyrics';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaFilter from 'types/MediaFilter';
import MediaFolderItem from 'types/MediaFolderItem';
import MediaFolder from 'types/MediaFolder';
import MediaListLayout from 'types/MediaListLayout';
import MediaObject from 'types/MediaObject';
import MediaPlaylist from 'types/MediaPlaylist';
import MediaSource, {MediaMultiSource, MediaSourceItems} from 'types/MediaSource';
import MediaType from 'types/MediaType';
import Pager, {Page, PagerConfig} from 'types/Pager';
import PersonalMediaLibrary from 'types/PersonalMediaLibrary';
import PersonalMediaService from 'types/PersonalMediaService';
import MediaServiceId from 'types/MediaServiceId';
import Pin, {Pinnable} from 'types/Pin';
import PlaybackData from 'types/PlaybackData';
import PlaybackReporter from 'types/PlaybackReporter';
import ServiceType from 'types/ServiceType';
import {
    getItemTypeFromSrc,
    getMediaObjectId,
    getTextFromHtml,
    uniqSortedByFrequency,
    Logger,
} from 'utils';
import {OpenSubsonicRequiredError} from 'services/errors';
import {createSingularMediaSource, createRadioStation} from 'services/mediaServices/mediaSources';
import {dispatchMetadataChanges} from 'services/metadata';
import SimpleMediaPager from 'services/pagers/SimpleMediaPager';
import SimplePager from 'services/pagers/SimplePager';
import WrappedPager from 'services/pagers/WrappedPager';
import fetchFirstPage from 'services/pagers/fetchFirstPage';
import {
    albumsLayout,
    defaultMediaItemCard,
    mostPlayedTracksLayout,
    radiosLayout,
    recentlyAddedAlbumsLayout,
} from 'components/MediaList/layouts';
import SubsonicApi from './SubsonicApi';
import SubsonicAuth from './SubsonicAuth';
import SubsonicPager from './SubsonicPager';
import SubsonicPlaybackReporter from './SubsonicPlaybackReporter';
import SubsonicSettings from './SubsonicSettings';
import SubsonicUtils from './SubsonicUtils';

const subsonicPlaylistsLayout: Partial<MediaListLayout> = {
    card: {
        h1: 'Name',
        h2: 'Description',
        h3: 'Progress',
        data: 'TrackCount',
    },
    details: ['Name', 'Description', 'TrackCount', 'Progress'],
};

const subsonicPlaylistItemsLayout: Partial<MediaListLayout> = {
    view: 'details',
    card: defaultMediaItemCard,
    details: ['Position', 'Title', 'Artist', 'Album', 'Duration', 'Year', 'Rating'],
};

export const subsonicPlaylistItems: MediaSourceItems<SetRequired<MediaItem, 'nanoId'>> = {
    itemKey: 'nanoId',
    layout: subsonicPlaylistItemsLayout,
    sort: {
        defaultSort: {
            sortBy: 'Position',
            sortOrder: 1,
        },
    },
};

export default class SubsonicService implements PersonalMediaService {
    readonly api: SubsonicApi;
    readonly utils: SubsonicUtils;
    readonly logger: Logger;
    readonly serviceType = ServiceType.PersonalMedia;
    readonly browsable = true;
    readonly id: MediaServiceId;
    readonly icon: MediaServiceId;
    readonly name: string;
    readonly url: string;
    readonly listingName: string | undefined;
    readonly playbackReporter: PlaybackReporter;
    readonly root: MediaMultiSource;
    readonly sources: PersonalMediaService['sources'];
    readonly labels: Partial<Record<LibraryAction, string>>;
    readonly editablePlaylists: MediaSource<MediaPlaylist>;
    readonly observeIsLoggedIn: (this: unknown) => Observable<boolean>;
    readonly isConnected: (this: unknown) => boolean;
    readonly isLoggedIn: (this: unknown) => boolean;
    readonly login: (this: unknown) => Promise<void>;
    readonly logout: (this: unknown) => Promise<void>;
    readonly reconnect: (this: unknown) => Promise<void>;
    disableRadios = false;
    disableTopTracks = false;
    loginHelpUrl = '';

    constructor(
        {
            id,
            name,
            url,
            listingName,
        }: Pick<PersonalMediaService, 'id' | 'name' | 'url' | 'listingName'>,
        readonly settings = new SubsonicSettings(id)
    ) {
        this.id = id;
        this.icon = id;
        this.name = name;
        this.url = url;
        this.listingName = listingName;
        this.utils = new SubsonicUtils(this);
        this.logger = new Logger(id);

        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const service = this;
        const api = (this.api = new SubsonicApi(id, settings));
        this.playbackReporter = new SubsonicPlaybackReporter(api);

        const auth = new SubsonicAuth(this);
        this.observeIsLoggedIn = auth.observeIsLoggedIn.bind(auth);
        this.isConnected = auth.isConnected.bind(auth);
        this.isLoggedIn = auth.isLoggedIn.bind(auth);
        this.login = auth.login.bind(auth);
        this.logout = auth.logout.bind(auth);
        this.reconnect = auth.reconnect.bind(auth);

        const search: MediaMultiSource = {
            id: `${id}/search`,
            title: 'Search',
            icon: 'search',
            searchable: true,
            sources: [
                this.createSearch<MediaItem>(ItemType.Media, {
                    id: 'songs',
                    title: 'Songs',
                    primaryItems: {
                        layout: {view: 'details'},
                    },
                }),
                this.createSearch<MediaAlbum>(ItemType.Album, {
                    id: 'albums',
                    title: 'Albums',
                }),
                this.createSearch<MediaArtist>(ItemType.Artist, {
                    id: 'artists',
                    title: 'Artists',
                }),
            ],
        };

        const likedSongs: MediaSource<MediaItem> = {
            id: `${id}/liked-songs`,
            title: 'My Songs',
            icon: 'heart',
            itemType: ItemType.Media,
            lockActionType: 'inLibrary',
            primaryItems: {
                emptyMessage: "You don't have any liked songs.",
            },

            search(): Pager<MediaItem> {
                return new SubsonicPager(
                    service,
                    ItemType.Media,
                    async (): Promise<Page<Subsonic.Song>> => {
                        const items = await api.getLikedSongs();
                        return {items, atEnd: true};
                    }
                );
            },
        };

        const likedAlbums: MediaSource<MediaAlbum> = {
            id: `${id}/liked-albums`,
            sourceId: `${id}/albums`,
            title: 'My Albums',
            icon: 'heart',
            itemType: ItemType.Album,
            lockActionType: 'inLibrary',
            primaryItems: {
                emptyMessage: "You don't have any liked albums.",
            },

            search(): Pager<MediaAlbum> {
                return new SubsonicPager(
                    service,
                    ItemType.Album,
                    async (): Promise<Page<Subsonic.Album>> => {
                        const items = await api.getLikedAlbums();
                        return {items};
                    }
                );
            },
        };

        const likedArtists: MediaSource<MediaArtist> = {
            id: `${id}/liked-artists`,
            sourceId: `${id}/artists`,
            title: 'My Artists',
            icon: 'heart',
            itemType: ItemType.Artist,
            lockActionType: 'inLibrary',
            defaultHidden: true,
            primaryItems: {
                emptyMessage: "You don't have any liked artists.",
            },

            search(): Pager<MediaArtist> {
                return new SubsonicPager(
                    service,
                    ItemType.Artist,
                    async (): Promise<Page<Subsonic.Artist>> => {
                        const items = await api.getLikedArtists();
                        return {items};
                    }
                );
            },
        };

        const topAlbums: MediaSource<MediaAlbum> = {
            id: `${id}/top-albums`,
            sourceId: `${id}/albums`,
            title: 'Top Rated',
            icon: 'star',
            itemType: ItemType.Album,
            lockActionType: 'rating',
            defaultHidden: true,
            primaryItems: {
                layout: {
                    ...albumsLayout,
                    card: {
                        ...albumsLayout.card,
                        data: 'Rating',
                    },
                },
            },

            search(): Pager<MediaAlbum> {
                if (!service.api.openSubsonic) {
                    throw new OpenSubsonicRequiredError();
                }
                return new SubsonicPager(
                    service,
                    ItemType.Album,
                    async (offset: number, count: number): Promise<Page<Subsonic.Album>> => {
                        const items = await api.getTopAlbums(offset, count);
                        return {items};
                    }
                );
            },
        };

        const recentlyAdded: MediaSource<MediaAlbum> = {
            id: `${id}/recently-added`,
            title: 'Recently Added',
            icon: 'recently-added',
            itemType: ItemType.Album,
            primaryItems: {
                layout: recentlyAddedAlbumsLayout,
            },

            search(): Pager<MediaAlbum> {
                return new SubsonicPager(
                    service,
                    ItemType.Album,
                    async (offset: number, count: number): Promise<Page<Subsonic.Album>> => {
                        const items = await api.getRecentlyAdded(offset, count);
                        return {items};
                    }
                );
            },
        };

        const recentlyPlayed: MediaSource<MediaAlbum> = {
            id: `${id}/recently-played`,
            title: 'Recently Played',
            icon: 'clock',
            itemType: ItemType.Album,

            search(): Pager<MediaAlbum> {
                return new SubsonicPager(
                    service,
                    ItemType.Album,
                    async (offset: number, count: number): Promise<Page<Subsonic.Album>> => {
                        const items = await api.getRecentlyPlayed(offset, count);
                        return {items};
                    }
                );
            },
        };

        const mostPlayed: MediaSource<MediaAlbum> = {
            id: `${id}/most-played`,
            title: 'Most Played',
            icon: 'most-played',
            itemType: ItemType.Album,
            primaryItems: {
                layout: mostPlayedTracksLayout,
            },

            search(): Pager<MediaAlbum> {
                return new SubsonicPager(
                    service,
                    ItemType.Album,
                    async (offset: number, count: number): Promise<Page<Subsonic.Album>> => {
                        const items = await api.getMostPlayed(offset, count);
                        return {items};
                    }
                );
            },
        };

        const playlists: MediaSource<MediaPlaylist> = {
            id: `${id}/playlists`,
            title: 'Playlists',
            icon: 'playlist',
            itemType: ItemType.Playlist,
            primaryItems: {
                layout: subsonicPlaylistsLayout,
            },
            secondaryItems: subsonicPlaylistItems,

            search(): Pager<MediaPlaylist> {
                return new SubsonicPager(
                    service,
                    ItemType.Playlist,
                    async (): Promise<Page<Subsonic.Playlist>> => {
                        const items = await api.getPlaylists();
                        return {items, atEnd: true};
                    }
                );
            },
        };

        const tracksByGenre: MediaSource<MediaItem> = {
            id: `${id}/tracks-by-genre`,
            title: 'Songs by Genre',
            icon: 'genre',
            itemType: ItemType.Media,
            filterType: FilterType.ByGenre,
            defaultHidden: true,

            search(genre?: MediaFilter): Pager<MediaItem> {
                if (genre) {
                    return new SubsonicPager(
                        service,
                        ItemType.Media,
                        async (
                            offset: number,
                            count: number
                        ): Promise<Page<Subsonic.MediaItem>> => {
                            const items = await api.getSongsByGenre(genre.id, offset, count);
                            return {items, total: genre.count};
                        }
                    );
                } else {
                    return new SimplePager();
                }
            },
        };

        const albumsByGenre: MediaSource<MediaAlbum> = {
            id: `${id}/albums-by-genre`,
            sourceId: `${id}/albums`,
            title: 'Albums by Genre',
            icon: 'genre',
            itemType: ItemType.Album,
            filterType: FilterType.ByGenre,

            search(genre?: MediaFilter): Pager<MediaAlbum> {
                if (genre) {
                    return new SubsonicPager(
                        service,
                        ItemType.Album,
                        async (offset: number, count: number): Promise<Page<Subsonic.Album>> => {
                            const items = await api.getAlbumsByGenre(genre.id, offset, count);
                            return {items, total: genre.count};
                        }
                    );
                } else {
                    return new SimplePager();
                }
            },
        };

        const albumsByDecade: MediaSource<MediaAlbum> = {
            id: `${id}/albums-by-decade`,
            sourceId: `${id}/albums`,
            title: 'Albums by Decade',
            icon: 'calendar',
            itemType: ItemType.Album,
            filterType: FilterType.ByDecade,

            search(decade?: MediaFilter): Pager<MediaAlbum> {
                if (decade) {
                    return new SubsonicPager(
                        service,
                        ItemType.Album,
                        async (offset: number, count: number): Promise<Page<Subsonic.Album>> => {
                            const items = await api.getAlbumsByDecade(decade.id, offset, count);
                            return {items};
                        }
                    );
                } else {
                    return new SimplePager();
                }
            },
        };

        const randomTracks: MediaSource<MediaItem> = {
            id: `${id}/random-tracks`,
            title: 'Random Songs',
            icon: 'shuffle',
            itemType: ItemType.Media,
            defaultHidden: true,

            search(): Pager<MediaItem> {
                return new SubsonicPager(service, ItemType.Media, async () => {
                    const items = await api.getRandomSongs(100);
                    return {items, atEnd: true};
                });
            },
        };

        const randomAlbums: MediaSource<MediaAlbum> = {
            id: `${id}/random-albums`,
            sourceId: `${id}/albums`,
            title: 'Random Albums',
            icon: 'shuffle',
            itemType: ItemType.Album,
            defaultHidden: true,

            search(): Pager<MediaAlbum> {
                return new SubsonicPager(service, ItemType.Album, async () => {
                    const items = await api.getRandomAlbums(100);
                    return {items, atEnd: true};
                });
            },
        };

        const musicVideos: MediaSource<MediaItem> = {
            id: `${id}/videos`,
            title: 'Music Videos',
            icon: 'video',
            itemType: ItemType.Media,
            mediaType: MediaType.Video,
            defaultHidden: true,
            primaryItems: {
                label: 'Videos',
            },

            search(): Pager<MediaItem> {
                return new SubsonicPager(
                    service,
                    ItemType.Media,
                    async (): Promise<Page<Subsonic.Video>> => {
                        const items = await api.getVideos();
                        return {items, atEnd: true};
                    }
                );
            },
        };

        const radio: MediaSource<MediaItem> = {
            id: `${id}/radio`,
            title: 'Radio',
            icon: 'radio',
            itemType: ItemType.Media,
            linearType: LinearType.Station,
            defaultHidden: true,
            primaryItems: {
                label: 'Radios',
                layout: radiosLayout,
            },

            search(): Pager<MediaItem> {
                return new SubsonicPager(
                    service,
                    ItemType.Media,
                    async (): Promise<Page<Subsonic.Radio>> => {
                        const items = await api.getInternetRadioStations();
                        return {items, atEnd: true};
                    }
                );
            },
        };

        const folders: MediaSource<MediaFolderItem> = {
            id: `${id}/folders`,
            title: 'Folders',
            icon: 'folder',
            itemType: ItemType.Folder,

            search(): Pager<MediaFolderItem> {
                const root: Writable<SetOptional<MediaFolder, 'pager'>> = {
                    itemType: ItemType.Folder,
                    src: '',
                    title: 'Folders',
                    fileName: '',
                    path: '',
                };

                const sortByName = (a: {name: string}, b: {name: string}) =>
                    a.name.localeCompare(b.name);

                root.pager = new SimpleMediaPager<MediaFolderItem>(async () =>
                    settings.libraries
                        .filter(({id}) => !!id)
                        .map(({id, title}) => {
                            const rootFolder: Writable<SetOptional<MediaFolder, 'pager'>> = {
                                itemType: ItemType.Folder,
                                src: `${id}:folder:${id}`,
                                title: title,
                                fileName: title,
                                path: `/${title}`,
                            };
                            const parentFolder: MediaFolderItem = {
                                ...(root as MediaFolder),
                                fileName: '../',
                            };
                            const backPager = new SimplePager<MediaFolderItem>([parentFolder]);
                            const folderPager = new SubsonicPager<MediaFolderItem>(
                                service,
                                ItemType.Folder,
                                async (): Promise<Page<Subsonic.Directory>> => {
                                    const indexes = await api.getIndexes(id);
                                    return {
                                        items: indexes
                                            .map((index) =>
                                                index.artist.map(
                                                    ({id, name}) =>
                                                        ({
                                                            id,
                                                            name,
                                                            title: name,
                                                        }) as Subsonic.Directory
                                                )
                                            )
                                            .flat()
                                            .sort(sortByName),
                                        atEnd: true,
                                    };
                                },
                                undefined,
                                rootFolder as MediaFolder
                            );

                            rootFolder.pager = new WrappedPager<MediaFolderItem>(
                                backPager,
                                folderPager
                            );

                            return rootFolder as MediaFolder;
                        })
                );

                return root.pager;
            },
        };

        this.root = search;

        this.sources = [
            likedSongs,
            likedAlbums,
            likedArtists,
            topAlbums,
            recentlyAdded,
            recentlyPlayed,
            mostPlayed,
            radio,
            playlists,
            tracksByGenre,
            albumsByGenre,
            albumsByDecade,
            randomTracks,
            randomAlbums,
            musicVideos,
            folders,
        ];

        this.editablePlaylists = playlists;

        this.labels = {
            [Action.AddToLibrary]: `Like on ${name}`,
            [Action.RemoveFromLibrary]: `Unlike on ${name}`,
        };
    }

    get audioLibraries(): readonly PersonalMediaLibrary[] {
        return this.settings.audioLibraries;
    }

    get host(): string {
        return this.settings.host;
    }

    get libraryId(): string {
        return this.settings.libraryId;
    }

    set libraryId(libraryId: string) {
        this.settings.libraryId = libraryId;
    }

    get libraries(): readonly PersonalMediaLibrary[] {
        return this.settings.libraries;
    }

    set libraries(libraries: readonly PersonalMediaLibrary[]) {
        this.settings.libraries = libraries;
    }

    observeLibraryId(): Observable<string> {
        return this.settings.observeLibraryId();
    }

    async addToPlaylist<T extends MediaItem>(
        playlist: MediaPlaylist,
        items: readonly T[]
    ): Promise<void> {
        const playlistId = this.getIdFromSrc(playlist);
        return this.api.addToPlaylist(
            playlistId,
            items.map((item) => this.getIdFromSrc(item))
        );
    }

    canPin(item: MediaObject): boolean {
        return item.itemType === ItemType.Playlist;
    }

    canRate<T extends MediaObject>(item: T): boolean {
        if (item.synthetic) {
            return false;
        }
        switch (item.itemType) {
            case ItemType.Media:
                return item.mediaType === MediaType.Audio && item.linearType !== LinearType.Station;

            case ItemType.Album:
            case ItemType.Artist:
                return true;

            default:
                return false;
        }
    }

    canStore<T extends MediaObject>(item: T): boolean {
        if (item.synthetic) {
            return false;
        }
        switch (item.itemType) {
            case ItemType.Media:
                return item.linearType !== LinearType.Station;

            case ItemType.Album:
            case ItemType.Artist:
                return true;

            default:
                return false;
        }
    }

    compareForRating<T extends MediaObject>(a: T, b: T): boolean {
        // This is not exactly right for albums (folderId vs albumId).
        // The only way to fix it is to make this function async.
        // It works for the majority of cases though.
        return a.src === b.src;
    }

    async createPlaylist<T extends MediaItem>(
        name: string,
        {description = '', isPublic = false, items = []}: CreatePlaylistOptions<T> = {}
    ): Promise<MediaPlaylist> {
        const playlist = await this.api.createPlaylist(
            name,
            description,
            isPublic,
            items.map((item) => this.getIdFromSrc(item))
        );
        return {
            src: `${this.id}:playlist:${playlist.id}`,
            title: name,
            itemType: ItemType.Playlist,
            pager: new SimplePager(),
            trackCount: items.length,
        };
    }

    createRadioPager(item: MediaItem): Pager<MediaItem> {
        if (item.linearType !== LinearType.Station) {
            throw Error('Not supported');
        }
        return new SubsonicPager<MediaItem>(this, ItemType.Media, async () => {
            const id = getMediaObjectId(item);
            const items = await this.api.getSimilarSongs(id);
            return {items, atEnd: true};
        });
    }

    createRelatedItemsPager<T extends MediaObject>(item: T): Pager<T> | undefined {
        const id = getMediaObjectId(item);
        switch (item.itemType) {
            case ItemType.Artist:
                return new SubsonicPager(this, ItemType.Artist, async () => {
                    const items = await this.api.getSimilarArtists(id);
                    return {items, atEnd: true};
                });

            case ItemType.Album:
                return new SubsonicPager(this, ItemType.Album, async () => {
                    let albumIds: string[] = [];
                    const artistSrc = item.links?.artists?.[0];
                    const artistId = artistSrc ? getMediaObjectId({src: artistSrc}) : '';
                    const [similarArtists, ...similarSongs] = await Promise.all([
                        artistId ? this.api.getSimilarArtists(artistId) : Promise.resolve([]),
                        this.api.getSimilarSongs(id),
                        artistId ? this.api.getSimilarSongs(artistId) : Promise.resolve([]),
                    ]);
                    if (similarArtists.length > 0) {
                        const similarArtistAlbums = await Promise.all(
                            similarArtists.map((artist) => this.api.getArtistAlbums(artist.id))
                        );
                        albumIds.push(...similarArtistAlbums.flat().map((album) => album.id));
                    }
                    albumIds.push(
                        ...similarSongs
                            .flat()
                            .filter((song) => song.artistId !== artistId)
                            .map((song) => song.albumId || '')
                    );
                    albumIds = albumIds.filter((albumId) => !!albumId && albumId !== id);
                    const uniqueAlbumIds = uniqSortedByFrequency(albumIds, true);
                    const items = await Promise.all(
                        uniqueAlbumIds.slice(0, 10).map((id) => this.api.getAlbum(id))
                    );
                    return {items, atEnd: true};
                });
        }
    }

    createSongsPager(item: MediaItem): Pager<MediaItem> {
        if (this.disableRadios || item.mediaType === MediaType.Video) {
            return new SimpleMediaPager(async () => [item]);
        } else {
            return new SimpleMediaPager(async () => {
                const id = getMediaObjectId(item);
                const radio = createRadioStation({
                    src: `${this.id}:song-radio:${id}`,
                    title: `${item.title} - Radio`,
                    thumbnails: item.thumbnails,
                });
                return [item, radio];
            });
        }
    }

    createSourceFromObject<T extends MediaObject>(src: string): MediaSource<T> {
        const itemType = getItemTypeFromSrc(src);
        switch (itemType) {
            case ItemType.Playlist:
                return createSingularMediaSource<MediaPlaylist>({
                    src,
                    itemType,
                    primaryItems: {
                        layout: subsonicPlaylistsLayout,
                    },
                    secondaryItems: subsonicPlaylistItems,
                }) as MediaSource<T>;

            default:
                return createSingularMediaSource<T>({
                    src,
                    itemType,
                });
        }
    }

    createSourceFromPin<T extends Pinnable>(pin: Pin): MediaSource<T> {
        return createSingularMediaSource<MediaPlaylist>({
            src: pin.src,
            itemType: ItemType.Playlist,
            isPin: true,
            primaryItems: {
                layout: subsonicPlaylistsLayout,
            },
            secondaryItems: subsonicPlaylistItems,
        }) as MediaSource<T>;
    }

    createTopTracksPager(id: string, name: string): Pager<MediaItem> {
        return new SubsonicPager(this, ItemType.Media, async () => {
            const items = await this.api.getTopSongs(id, name);
            return {items, atEnd: true};
        });
    }

    async editPlaylist(playlist: MediaPlaylist): Promise<MediaPlaylist> {
        await this.api.editPlaylist(playlist);
        return playlist;
    }

    async getFilters(filterType: FilterType, itemType: ItemType): Promise<readonly MediaFilter[]> {
        return this.api.getFilters(filterType, itemType);
    }

    async getLyrics(item: MediaItem): Promise<Lyrics | null> {
        return this.api.getLyrics(item);
    }

    async getMediaObject<T extends MediaObject>(src: string): Promise<T> {
        const [, type, ...rest] = src.split(':');
        const id = rest.join(':');
        switch (type) {
            case 'album': {
                const album = await this.api.getAlbum(id);
                return this.utils.createMediaAlbum(album) as T;
            }
            case 'artist': {
                const artist = await this.api.getArtist(id);
                return this.utils.createMediaArtist(artist) as T;
            }
            case 'playlist': {
                const playlist = await this.api.getPlaylist(id);
                return this.utils.createMediaPlaylist(playlist) as T;
            }
            case 'song': {
                const song = await this.api.getSong(id);
                return this.utils.createMediaItemFromSong(song) as T;
            }
            default:
                throw Error('Not supported');
        }
    }

    async addMetadata<T extends MediaObject>(item: T): Promise<T> {
        const itemType = item.itemType;
        const id = this.getIdFromSrc(item);
        if (item.synthetic) {
            return item;
        }
        if (itemType === ItemType.Media && item.linearType) {
            return item;
        }
        if (itemType === ItemType.Album && item.description === undefined) {
            const info = await this.api.getAlbumInfo(id, item.subsonic?.isDir);
            item = {
                ...item,
                // These values sometimes come through as `{}` from Ampache.
                description: typeof info.notes === 'string' ? getTextFromHtml(info.notes) : '',
                release_mbid:
                    item.release_mbid ||
                    (typeof info.musicBrainzId === 'string' ? info.musicBrainzId : undefined),
            };
        } else if (itemType === ItemType.Artist && item.description === undefined) {
            const info = await this.api.getArtistInfo(id);
            item = {
                ...item,
                description: getTextFromHtml(info.biography),
                artist_mbid:
                    item.artist_mbid ||
                    (typeof info.musicBrainzId === 'string' ? info.musicBrainzId : undefined),
            };
        }
        return item;
    }

    async createShareLink(item: MediaObject): Promise<string> {
        if (item.itemType === ItemType.Media || item.itemType === ItemType.Album) {
            if (item.shareLink) {
                return item.shareLink;
            }
            const id = getMediaObjectId(item);
            try {
                const shareLink = await this.api.createShare(id);
                if (!shareLink) {
                    throw Error('Could not create share link');
                }
                dispatchMetadataChanges({
                    match: (object) => object.src === item.src,
                    values: {shareLink},
                });
                return shareLink;
            } catch (err: any) {
                if (err?.code === 70) {
                    throw Error('Not supported');
                } else {
                    throw err;
                }
            }
        } else {
            throw Error('Not supported');
        }
    }

    getPlayableUrl(item: MediaItem): string {
        return this.api.getPlayableUrl(item);
    }

    async getPlaybackData(item: MediaItem): Promise<PlaybackData> {
        return this.api.getPlaybackData(item);
    }

    getServerInfo(): Promise<Record<string, string>> {
        return this.api.getServerInfo();
    }

    getThumbnailUrl(url: string): string {
        return url.replace(`{${this.id}-credentials}`, this.settings.credentials);
    }

    async lookup(
        artist: string,
        title: string,
        limit = 50,
        timeout?: number
    ): Promise<readonly MediaItem[]> {
        if (!artist || !title) {
            return [];
        }
        // Bandcamp's Subsonic API currently not working with artist searches.
        const query = this.id === 'bandcamp' ? title : `${artist} ${title}`;
        const options: Partial<PagerConfig> = {pageSize: limit, maxSize: limit, passive: true};
        const pager = new SubsonicPager<MediaItem>(
            this,
            ItemType.Media,
            async (offset: number, count: number): Promise<Page<Subsonic.Song>> => {
                const items = await this.api.searchSongs(query, offset, count);
                return {items};
            },
            options
        );
        return fetchFirstPage(pager, {timeout});
    }

    async rate(item: MediaObject, rating: number): Promise<void> {
        if (!this.canRate(item)) {
            return;
        }
        const id = this.getIdFromSrc(item);
        await this.api.setRating(id, rating);
    }

    async store(item: MediaObject, inLibrary: boolean): Promise<void> {
        if (!this.canStore(item)) {
            return;
        }
        const method = inLibrary ? 'star.view' : 'unstar.view';
        const id = this.getIdFromSrc(item);
        switch (item.itemType) {
            case ItemType.Media:
                await this.api.get(method, {id});
                break;

            case ItemType.Album:
                await this.api.get(method, {albumId: id});
                break;

            case ItemType.Artist:
                await this.api.get(method, {artistId: id});
                break;
        }
    }

    private createSearch<T extends MediaObject>(
        itemType: T['itemType'],
        props: Except<MediaSource<T>, 'itemType' | 'icon' | 'search'>
    ): MediaSource<T> {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const service = this;
        const api = this.api;

        return {
            ...props,
            itemType,
            id: `${this.id}/search/${props.id}`,
            icon: 'search',
            primaryItems: {
                ...props.primaryItems,
                get emptyMessage() {
                    return api.openSubsonic ? undefined : 'Please enter a search term';
                },
            },

            search({q = ''}: {q?: string} = {}): Pager<T> {
                q = q.trim();
                if (!q && !api.openSubsonic) {
                    return new SimplePager();
                }
                return new SubsonicPager(
                    service,
                    itemType,
                    async (offset: number, count: number) => {
                        switch (itemType) {
                            case ItemType.Media: {
                                const items = await api.searchSongs(q, offset, count);
                                return {items};
                            }

                            case ItemType.Album: {
                                const items = await api.searchAlbums(q, offset, count);
                                return {items};
                            }

                            case ItemType.Artist: {
                                const items = await api.searchArtists(q, offset, count);
                                return {items};
                            }

                            default:
                                throw TypeError('Search not supported for this type of media');
                        }
                    }
                );
            },
        };
    }

    private getIdFromSrc({src}: {src: string}): string {
        const [, , ...rest] = src.split(':');
        return rest.join(':');
    }
}
