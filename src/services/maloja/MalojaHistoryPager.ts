import MediaItem from 'types/MediaItem';
import {PagerConfig} from 'types/Pager';
import SequentialPager from 'services/pagers/SequentialPager';
import malojaApi from './malojaApi';
import {createMediaObjects} from './malojaUtils';

export type MalojaHistoryPagerParams = {
    from?: number;
    to?: number;
};

export default class MalojaHistoryPager extends SequentialPager<MediaItem> {
    #pageNumber = 0;

    constructor(params: MalojaHistoryPagerParams, options?: Partial<PagerConfig<MediaItem>>) {
        const dateParams: Partial<Record<'from' | 'to', string | undefined>> = {};
        const toDateString = (time: number) =>
            new Date(time * 1000).toISOString().slice(0, 10).replaceAll('-', '/');

        if (params.from) {
            dateParams.from = toDateString(params.from);
        }
        if (params.to) {
            dateParams.to = toDateString(params.to);
        }

        super(
            async (pageSize) => {
                const [total, scrobbles] = await Promise.all([
                    malojaApi.getScrobbleCount(dateParams),
                    malojaApi.getScrobbles({
                        ...dateParams,
                        page: this.#pageNumber,
                        perpage: pageSize,
                    }),
                ]);
                this.#pageNumber++;
                return {
                    items: createMediaObjects(
                        scrobbles.filter(
                            (item) =>
                                (params.from ? item.time >= params.from : true) &&
                                (params.to ? item.time < params.to : true)
                        )
                    ),
                    total,
                };
            },
            {pageSize: 100, ...options}
        );
    }
}
