import {useEffect, useState} from 'react';
import {defer, mergeMap, tap} from 'rxjs';
import MediaItem from 'types/MediaItem';
import listenbrainzApi from 'services/listenbrainz/listenbrainzApi';

export default function usePlaylistItems<T extends MediaItem>(items: readonly T[]): readonly T[] {
    const [currentItems, setCurrentItems] = useState<readonly T[]>(items);
    const [currentSrcs, setCurrentSrcs] = useState('');

    useEffect(() => {
        const newSrcs = items.map((item) => item.src).join('|');
        if (newSrcs !== currentSrcs) {
            const subscription = defer(() => Promise.resolve())
                .pipe(
                    tap(() => setCurrentSrcs(newSrcs)),
                    mergeMap(() => listenbrainzApi.addMetadata(items))
                )
                .subscribe(setCurrentItems);
            return () => subscription.unsubscribe();
        }
    }, [items, currentSrcs]);

    return currentItems;
}
