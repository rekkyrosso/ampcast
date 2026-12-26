import ItemType from 'types/ItemType';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import {getListens} from 'services/localdb/listens';
import {Logger} from 'utils';
import {
    createMediaItemFromArtistAndTitle,
    createMediaItemFromTitle,
    dispatchMetadataChanges,
} from 'services/metadata';

const logger = new Logger('youtubeMetadata');

export async function addMetadata<T extends MediaObject>(item: T): Promise<T> {
    try {
        if (item.itemType !== ItemType.Media) {
            return item;
        }
        if (item.scrobbleAs) {
            return item;
        }
        const title = sanitizeTitle(item.title);
        let foundItem = getScrobbleDataFromListens(item.src);
        if (!foundItem) {
            foundItem = await createMediaItemFromTitle(title);
        }
        if (!foundItem) {
            const owner = item.owner?.name;
            if (owner) {
                const [artist] = owner.split(' - ');
                foundItem = await createMediaItemFromArtistAndTitle(artist, title);
            }
        }
        if (foundItem) {
            const scrobbleAs: MediaItem['scrobbleAs'] = foundItem.scrobbleAs || {
                artist: foundItem.artists?.[0] || '',
                title: foundItem.title,
                album: foundItem.album,
            };
            dispatchMetadataChanges({
                match: (object) => object.src === item.src,
                values: {scrobbleAs},
            });
            return {...item, scrobbleAs};
        }
    } catch (err) {
        logger.error(err);
    }
    return item;
}

function getScrobbleDataFromListens(src: string): MediaItem | null {
    return getListens().find((listen) => listen.src === src && listen.scrobbleAs?.artist) || null;
}

function sanitizeTitle(title: string): string {
    title = removeEmojis(title);
    title = web_scrobbler_sanitizeTitle(title);
    title = title.replace(/\(visuali[sz]er?\)/i, '');
    title = title.replace(/\|.*$/, '');
    title = title.replace(/\s+/g, ' ');
    return title.trim();
}

function removeEmojis(title: string): string {
    return title
        .replace(
            /([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g,
            ''
        )
        .replace(/\s+/g, ' ');
}

// From: https://github.com/web-scrobbler/web-scrobbler/blob/master/src/core/content/util.ts
function web_scrobbler_sanitizeTitle(title: string): string {
    // Remove [genre] or 【genre】 from the beginning of the title
    title = title.replace(/^((\[[^\]]+\])|(【[^】]+】))\s*-*\s*/i, '');

    // Remove track (CD and vinyl) numbers from the beginning of the title
    title = title.replace(/^\s*([a-zA-Z]{1,2}|[0-9]{1,2})[1-9]?\.\s+/i, '');

    // Remove - preceding opening bracket
    title = title.replace(/-\s*([「【『])/, '$1');

    // 【/(*Music Video/MV/PV*】/)
    title = title.replace(/[(［【][^(［【]*?((Music Video)|(MV)|(PV)).*?[】］)]/i, '');

    // 【/(東方/オリジナル*】/)
    title = title.replace(/[(［【]((オリジナル)|(東方)).*?[】］)]+?/, '');

    // MV/PV if followed by an opening/closing bracket
    title = title.replace(/((?:Music Video)|MV|PV)([「［【『』】］」])/i, '$2');

    // MV/PV if ending and with whitespace in front
    title = title.replace(/\s+(MV|PV)$/i, '');

    return title;
}
