import {useEffect, useState} from 'react';
import {defer, filter, map, mergeMap, take, tap} from 'rxjs';
import {exists, formatDate} from 'utils';
import malojaApi from '../malojaApi';
import malojaSettings from '../malojaSettings';

const defaultStartDate = '2015-01-01';

export default function useHistoryStart() {
    const [startedAt, setStartedAt] = useState(malojaSettings.firstScrobbledAt);
    const noStartDate = startedAt === '' || startedAt === defaultStartDate;

    useEffect(() => {
        if (noStartDate) {
            setStartedAt(defaultStartDate);
            const subscription = defer(() => Promise.resolve())
                .pipe(
                    mergeMap(() => malojaApi.getScrobbleCount()),
                    mergeMap((count) => malojaApi.getScrobbles({page: count - 1, perpage: 1})),
                    map(([listen]) => listen.time),
                    filter(exists),
                    map((time) => new Date(time * 1000)),
                    map(formatDate),
                    tap((firstScrobbledAt) => (malojaSettings.firstScrobbledAt = firstScrobbledAt)),
                    take(1)
                )
                .subscribe(setStartedAt);
            return () => subscription.unsubscribe();
        }
    }, [noStartDate]);

    return startedAt;
}
