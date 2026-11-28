import React from 'react';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaFolder from 'types/MediaFolder';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaPlaylist from 'types/MediaPlaylist';
import MediaServiceId from 'types/MediaServiceId';
import PlaylistItem from 'types/PlaylistItem';
import {isListen} from 'services/localdb/listens';
import {getService} from 'services/mediaServices';
import DefaultActions, {ActionsProps} from 'components/Actions';
import Badges from 'components/Badges';
import CoverArt, {CoverArtProps} from 'components/CoverArt';
import ExternalLink from 'components/ExternalLink';
import {getCountString} from 'components/MediaList/mediaListFields';
import MediaSourceLabel from 'components/MediaSources/MediaSourceLabel';
import TextBox from 'components/TextBox';
import Time from 'components/Time';
import ScrobblingOptions from './ScrobblingOptions';
import useActiveItem from './useActiveItem';
import './MediaInfo.scss';

export interface MediaInfoProps<T extends MediaObject> {
    item: T;
    scrobblingOptions?: boolean;
}

export default function MediaInfo<T extends MediaObject>({
    item,
    scrobblingOptions,
}: MediaInfoProps<T>) {
    const activeItem = useActiveItem(item, true) as any; // TODO: Why?

    switch (item.itemType) {
        case ItemType.Media:
            return <MediaItemInfo item={activeItem} scrobblingOptions={scrobblingOptions} />;

        case ItemType.Artist:
            return <ArtistInfo item={activeItem} />;

        case ItemType.Album:
            return <AlbumInfo item={activeItem} />;

        case ItemType.Playlist:
            return <PlaylistInfo item={activeItem} />;

        case ItemType.Folder:
            return <FolderInfo item={activeItem} />;
    }
}

function MediaItemInfo({
    item,
    scrobblingOptions = item.linearType === LinearType.Station && !isListen(item),
}: MediaInfoProps<MediaItem>) {
    return (
        <article className="media-info">
            <div className="media-info-main">
                <Thumbnail item={item} extendedSearch />
                <Title title={item.title} />
                {item.linearType === LinearType.Station ? (
                    <Country country={item.country} />
                ) : (
                    <Duration duration={item.duration} />
                )}
                <Artist artist={item.artists?.join(', ')} />
                <Owner owner={item.owner} />
                <AlbumAndYear album={item.album} year={item.year} />
                <Track album={item.album} disc={item.disc} track={item.track} />
                {item.linearType ? <StationName stationName={item.stationName} /> : null}
                <Genre genres={item.genres} />
                <Plays playCount={item.globalPlayCount} />
                <Likes likes={item.globalLikes} />
                <div className="media-info-icon-bar">
                    <Badges item={item} />
                    <Actions item={item} />
                </div>
            </div>
            <Description description={item.description} />
            <ExternalView
                url={item.externalUrl}
                src={item.src}
                isExternalMedia={item.isExternalMedia}
            />
            {scrobblingOptions && isPlaylistItem(item) ? <ScrobblingOptions item={item} /> : null}
        </article>
    );
}

function AlbumInfo({item: album}: MediaInfoProps<MediaAlbum>) {
    return (
        <article className="media-info">
            <div className="media-info-main">
                <Thumbnail item={album} extendedSearch />
                <Title title={album.title} />
                <Artist artist={album.artists?.join(', ')} />
                <Year year={album.year} />
                <Genre genres={album.genres} />
                <Likes likes={album.globalLikes} />
                <div className="media-info-icon-bar">
                    <Badges item={album} />
                    <Actions item={album} />
                </div>
            </div>
            <Description description={album.description} />
            <ExternalView url={album.externalUrl} src={album.src} />
        </article>
    );
}

function ArtistInfo({item: artist}: MediaInfoProps<MediaArtist>) {
    return (
        <article className="media-info">
            <div className="media-info-main">
                <Thumbnail item={artist} />
                <Title title={artist.title} />
                <Country country={artist.origin} />
                <Genre genres={artist.genres} />
                <Followers followers={artist.followers} />
                <Likes likes={artist.globalLikes} />
                <div className="media-info-icon-bar">
                    <Badges item={artist} />
                    <Actions item={artist} />
                </div>
            </div>
            <Description description={artist.description} />
            <ExternalView url={artist.externalUrl} src={artist.src} />
        </article>
    );
}

function PlaylistInfo({item: playlist}: MediaInfoProps<MediaPlaylist>) {
    return (
        <article className="media-info">
            <div className="media-info-main">
                <Thumbnail item={playlist} />
                <Title title={playlist.title} />
                <Owner owner={playlist.owner} defaultLabel="Curator" />
                <TrackCount trackCount={playlist.trackCount} />
                <Genre genres={playlist.genres} />
                <Likes likes={playlist.globalLikes} />
                <div className="media-info-icon-bar">
                    <Actions item={playlist} />
                </div>
            </div>
            <Description description={playlist.description} />
            <ExternalView url={playlist.externalUrl} src={playlist.src} />
        </article>
    );
}

function FolderInfo({item: folder}: MediaInfoProps<MediaFolder>) {
    return (
        <article className="media-info">
            <div className="media-info-main">
                <Thumbnail item={folder} />
                <Title title={folder.title} />
            </div>
        </article>
    );
}

function Title<T extends MediaObject>({title}: Pick<T, 'title'>) {
    return <h3 className="title">{title || '(no title)'}</h3>;
}

function Description<T extends MediaPlaylist>({description}: Pick<T, 'description'>) {
    if (description) {
        let provider = '';
        description = description.replace(/\n\ncredit:(\w+)$/, (_, credit) => {
            const service = getService(credit);
            provider = service?.name || credit;
            return '';
        });
        return (
            <TextBox className="description">
                {description.split(/\n\n+/).map((text, index) => (
                    <p className={/\n|https?:/.test(text) ? 'free-text' : ''} key={index}>
                        {text
                            .split('\n')
                            .map((line) => <>{line}</>)
                            // This is basically `Array.join(',')` in React.
                            .reduce(
                                (list: React.JSX.Element | null, item: React.JSX.Element | null) =>
                                    // prettier-ignore
                                    list ? (<>{list}<br />{item}</>) : item,
                                null
                            )}
                    </p>
                ))}
                {provider ? <p className="credit">{`provided by ${provider}`}</p> : null}
            </TextBox>
        );
    } else {
        return null;
    }
}

function Duration<T extends MediaItem>({duration}: Pick<T, 'duration'>) {
    return (
        <p className="duration">
            <Time className="text" time={duration} asDuration />
        </p>
    );
}

function TrackCount<T extends MediaAlbum | MediaPlaylist>({trackCount}: Pick<T, 'trackCount'>) {
    if (trackCount == null) {
        return null;
    }
    const value = Number(trackCount);
    return isNaN(value) ? null : <p className="track-count">{value.toLocaleString()}</p>;
}

function Artist({artist}: {artist?: string}) {
    return artist ? (
        <h4 className="artist">
            <span className="text-label">By:</span> {artist}
        </h4>
    ) : null;
}

export function Owner<T extends MediaItem | MediaPlaylist>({
    owner,
    defaultLabel = 'Owner',
}: Pick<T, 'owner'> & {defaultLabel?: string}) {
    if (!owner || !owner.name) {
        return null;
    }
    return (
        <p className="owner">
            {owner.label || defaultLabel}:{' '}
            {owner.url ? <ExternalLink href={owner.url}>{owner.name}</ExternalLink> : owner.name}
        </p>
    );
}

function StationName<T extends MediaItem>({stationName}: Pick<T, 'stationName'>) {
    return stationName ? (
        <p className="station-name">
            <span className="text-label">Station:</span> {stationName}
        </p>
    ) : null;
}

function ExternalView({
    src,
    url = '',
    isExternalMedia,
}: {
    src: string;
    url?: string | undefined;
    isExternalMedia?: boolean | undefined;
}) {
    if (isExternalMedia) {
        return url ? (
            <p className="external-view">
                <ExternalLink href={url} />
            </p>
        ) : null;
    }

    const [serviceId] = src.split(':');
    let serviceName = serviceId;

    switch (serviceId) {
        case 'musicbrainz':
            serviceName = 'MusicBrainz';
            break;

        case 'listenbrainz':
            if (/musicbrainz/.test(url)) {
                serviceName = 'MusicBrainz';
            } else {
                serviceName = 'ListenBrainz';
            }
            break;

        case 'blob':
        case 'file':
            serviceName = 'local file system';
            break;

        case 'http':
        case 'https':
            if (url) {
                return (
                    <p className="external-view">
                        <ExternalLink href={url} />
                    </p>
                );
            } else {
                serviceName = 'external source';
            }
            break;

        case 'internet-radio':
            return null;

        default:
            serviceName = getService(serviceId)?.name || serviceName;
    }

    return (
        <p className="external-view">
            {url ? (
                <ExternalLink icon={serviceId as MediaServiceId} href={url}>
                    View on {serviceName}
                </ExternalLink>
            ) : (
                <MediaSourceLabel
                    icon={serviceId as MediaServiceId}
                    text={`Provided by ${serviceName}`}
                />
            )}
        </p>
    );
}

function AlbumAndYear<T extends MediaItem>({album, year}: Pick<T, 'album' | 'year'>) {
    return (
        <>
            {album ? (
                <h4 className="album">
                    <span className="text-label">From:</span> {album}
                </h4>
            ) : null}
            {year ? (
                <p>
                    <span className="text-label">Year:</span> {year}
                </p>
            ) : null}
        </>
    );
}

function Track<T extends MediaItem>({album, disc = 1, track}: Pick<T, 'album' | 'disc' | 'track'>) {
    if (album && track) {
        return (
            <p className="track">
                Track: {track}
                {disc > 1 ? ` (Disc ${disc})` : ''}
            </p>
        );
    }
    return null;
}

function Year<T extends MediaItem>({year}: Pick<T, 'year'>) {
    if (year) {
        return <p className="year">Year: {year}</p>;
    } else {
        return null;
    }
}

function Genre<T extends MediaItem>({genres}: Pick<T, 'genres'>) {
    if (genres?.length) {
        if (genres.length === 1) {
            genres = genres[0].split(/\s*[,;/]\s*/);
        }
        return (
            <p className="genre">
                <span className="text-label">Genre:</span> {genres.slice(0, 10).join(', ')}
            </p>
        );
    } else {
        return null;
    }
}

function Country({country}: {country?: string}) {
    if (country) {
        return <p className="country">From: {country}</p>;
    } else {
        return null;
    }
}

function Followers({followers}: {followers?: number}) {
    if (followers) {
        return <p className="followers">Followers: {getCountString(followers)}</p>;
    } else {
        return null;
    }
}

function Likes({likes}: {likes?: number}) {
    if (likes) {
        return <p className="likes">Likes: {getCountString(likes)}</p>;
    } else {
        return null;
    }
}

function Plays({playCount}: {playCount?: number}) {
    if (playCount) {
        return <p className="plays">Plays: {getCountString(playCount)}</p>;
    } else {
        return null;
    }
}

export function Thumbnail({className = '', ...props}: CoverArtProps) {
    return (
        <div className={`thumbnail ${className}`}>
            <CoverArt size={480} {...props} />
        </div>
    );
}

function Actions({item}: ActionsProps) {
    return <DefaultActions item={item} location="info" />;
}

function isPlaylistItem(item: MediaItem): item is PlaylistItem {
    return 'id' in item;
}
