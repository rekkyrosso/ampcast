import {useEffect, useState} from 'react';
import {defer, mergeMap, take, tap} from 'rxjs';
import koitoApi from '../koitoApi';
import koitoSettings from '../koitoSettings';

const serviceStartDate = '2015-01-01';

export default function useHistoryStart() {
    const [startedAt, setStartedAt] = useState(koitoSettings.firstScrobbledAt);
    const noStartDate = startedAt === '' || startedAt === serviceStartDate;

    useEffect(() => {
        if (noStartDate) {
            setStartedAt(serviceStartDate);
            const subscription = defer(() => Promise.resolve())
                .pipe(
                    mergeMap(() => koitoApi.getFirstScrobbledAt()),
                    tap(
                        (firstScrobbledAt) =>
                            (koitoSettings.firstScrobbledAt = firstScrobbledAt)
                    ),
                    take(1)
                )
                .subscribe(setStartedAt);
            return () => subscription.unsubscribe();
        }
    }, [noStartDate]);

    return startedAt;
}
