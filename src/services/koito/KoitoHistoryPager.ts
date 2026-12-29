import MediaItem from 'types/MediaItem';
import {PagerConfig} from 'types/Pager';
import SequentialPager from 'services/pagers/SequentialPager';
import koitoApi from './koitoApi';
import {createMediaObjects} from './koitoUtils';

export interface KoitoHistoryPagerParams {
    from?: number;
    to?: number;
}

type DateParams = Record<'year' | 'week', number> | Record<'period', string>;

export default class KoitoHistoryPager extends SequentialPager<MediaItem> {
    #pageNumber = 0;

    constructor(params: KoitoHistoryPagerParams, options?: Partial<PagerConfig<MediaItem>>) {
        const parseDate = (date: string): number => Math.floor(Date.parse(date) / 1000);
        const dateParams: Partial<DateParams> = {};
        const toDateParams = (time: number): DateParams => {
            const date = new Date(time * 1000);
            if (isToday(date)) {
                return {period: 'day'};
            } else {
                return getWeekAndYear(date);
            }
        };
        let allTime = false;

        if (params.from) {
            Object.assign(dateParams, toDateParams(params.from));
        } else if (params.to) {
            Object.assign(dateParams, toDateParams(params.to));
        } else {
            Object.assign(dateParams, {period: 'all_time'});
            allTime = true;
        }

        super(
            async () => {
                const page = await koitoApi.get<Koito.Page<Koito.Listen>>('listens', {
                    ...dateParams,
                    page: this.#pageNumber,
                });
                this.#pageNumber = page.current_page + 1;
                return {
                    items: createMediaObjects(
                        page.items.filter(
                            (item) =>
                                (params.from ? parseDate(item.time) >= params.from : true) &&
                                (params.to ? parseDate(item.time) < params.to : true)
                        )
                    ),
                    total: allTime ? page.total_record_count : undefined,
                    atEnd: !page.has_next_page,
                };
            },
            {pageSize: 100, ...options}
        );
    }
}

function isToday(date: Date): boolean {
    const today = new Date();
    return (
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate()
    );
}

function getWeekAndYear(date: Date): Record<'year' | 'week', number> {
    const DAY = 24 * 60 * 60_000;
    const WEEK = 7 * DAY;
    const year = date.getFullYear();
    let firstSunday = new Date(year, 0, 1);
    while (firstSunday.getDay() !== 0) {
        firstSunday = new Date(Number(firstSunday) + DAY);
    }
    const days = Math.floor((Number(date) - Number(firstSunday) + WEEK) / DAY);
    const week = Math.floor(days / 7) + 1;
    return {year, week};
}
