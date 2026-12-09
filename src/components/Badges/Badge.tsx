import React, {useCallback} from 'react';
import AlbumType from 'types/AlbumType';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import {copyToClipboard} from 'utils';
import {getServiceFromSrc} from 'services/mediaServices';
import {error} from 'components/Dialog';
import {CopyButton} from 'components/Button';
import Icon from 'components/Icon';
import './Badge.scss';

export interface BadgeProps {
    children?: React.ReactNode;
    className?: string;
    title?: string;
}

export function Badge({className = '', title, children}: BadgeProps) {
    return (
        <span className={`badge ${className}`} title={title}>
            <span className="badge-text">{children}</span>
        </span>
    );
}

export interface AlbumTypeBadgeProps {
    item: MediaAlbum;
}

export function AlbumTypeBadge({item}: AlbumTypeBadgeProps) {
    return item.albumType && item.albumType !== AlbumType.Album ? (
        <Badge className="album-type">{item.albumType}</Badge>
    ) : null;
}

export interface BitRateBadgeProps {
    item: MediaItem;
}

export function BitRateBadge({item}: BitRateBadgeProps) {
    return item.bitRate ? (
        <Badge className="bit-rate" title="Bit rate">
            {item.bitRate}
        </Badge>
    ) : null;
}

export interface ExplicitBadgeProps {
    item: MediaItem | MediaAlbum;
}

export function ExplicitBadge({item}: ExplicitBadgeProps) {
    return item.explicit ? (
        <Badge className="explicit" title="Explicit content">
            E
        </Badge>
    ) : null;
}

export interface LivePlaybackBadgeProps {
    item: MediaItem;
}

export function LivePlaybackBadge({item}: LivePlaybackBadgeProps) {
    return item.isLivePlayback ? <Badge className="live-playback">Live</Badge> : null;
}

export interface ReplayGainBadgeProps {
    item: MediaItem;
}

export function ReplayGainBadge({item}: ReplayGainBadgeProps) {
    return (item.albumGain ?? item.trackGain) != null ? (
        <Badge className="replay-gain" title="ReplayGain metadata">
            RG
        </Badge>
    ) : null;
}

export interface ShareLinkProps {
    item: MediaItem | MediaAlbum;
}

export function ShareLink({item}: ShareLinkProps) {
    const service = getServiceFromSrc(item);

    const handleClick = useCallback(async () => {
        try {
            let shareLink = item.shareLink;
            if (!shareLink && service?.createShareLink) {
                shareLink = await service.createShareLink(item);
            }
            await copyToClipboard(shareLink);
        } catch (err: any) {
            error({message: err?.message || 'Could not create share link'});
        }
    }, [item, service]);

    return item.shareLink || service?.createShareLink ? (
        <CopyButton
            className="badge share-link"
            title="Copy link to clipboard"
            onClick={handleClick}
        >
            Share link
        </CopyButton>
    ) : null;
}

export interface ExternalLinkBadgeProps {
    item: MediaItem | MediaAlbum | MediaArtist;
}

export function LastFmBadge({item}: ExternalLinkBadgeProps) {
    if (/^(lastfm|listenbrainz|sonosphere|mixcloud|musicbrainz):/.test(item.src) || item.synthetic) {
        return;
    }
    if (
        item.itemType === ItemType.Media &&
        item.linearType &&
        item.linearType !== LinearType.MusicTrack
    ) {
        return;
    }
    const title = encodeURIComponent(item.title);

    let path = '';
    switch (item.itemType) {
        case ItemType.Media: {
            const artist = encodeURIComponent(item.artists?.[0] || '');
            if (artist && title) {
                path = `${artist}/${encodeURIComponent(item.album || '') || '_'}/${title}`;
            }
            break;
        }

        case ItemType.Album: {
            const artist = encodeURIComponent(item.artists?.[0] || '');
            if (artist && title) {
                path = `${encodeURIComponent(artist)}/${title}`;
            }
            break;
        }

        case ItemType.Artist:
            if (item.title) {
                path = title;
            }
            break;
    }
    if (path) {
        return (
            /* eslint-disable-next-line react/jsx-no-target-blank */
            <a
                className="badge external lastfm"
                href={`https://www.last.fm/music/${path.replaceAll('%20', '+')}`}
                title="View on last.fm"
                target="_blank"
                rel="noopener"
            >
                <Icon name="lastfm" />
            </a>
        );
    }
}

export function MusicBrainzBadge({item}: ExternalLinkBadgeProps) {
    if (/^(lastfm|listenbrainz|musicbrainz):/.test(item.src)) {
        return;
    }
    let path = '';
    switch (item.itemType) {
        case ItemType.Media:
            if (item.recording_mbid) {
                path = `recording/${item.recording_mbid}`;
            } else if (item.track_mbid) {
                path = `track/${item.track_mbid}`;
            }
            break;

        case ItemType.Album:
            if (item.release_mbid) {
                path = `release/${item.release_mbid}`;
            }
            break;

        case ItemType.Artist:
            if (item.artist_mbid) {
                path = `artist/${item.artist_mbid}`;
            }
            break;
    }
    if (path) {
        return (
            /* eslint-disable-next-line react/jsx-no-target-blank */
            <a
                className="badge external musicbrainz"
                href={`https://musicbrainz.org/${path}`}
                title="View on MusicBrainz"
                target="_blank"
                rel="noopener"
            >
                <Icon name="musicbrainz" />
            </a>
        );
    }
}

export interface VideoBadgeProps {
    item: MediaItem;
}

export function VideoBadge({item}: VideoBadgeProps) {
    return item.mediaType === MediaType.Video ? (
        <span className="badge video">
            <Icon name="video" />
            <span className="text">Video</span>
        </span>
    ) : null;
}
