import {Primitive} from 'type-fest';
import MediaObject from 'types/MediaObject';
import {PagerConfig} from 'types/Pager';
import SequentialPager from 'services/pagers/SequentialPager';
import koitoApi from './koitoApi';
import {createMediaObjects} from './koitoUtils';

export default class KoitoPager<T extends MediaObject> extends SequentialPager<T> {
    #pageNumber = 0;

    constructor(
        path: string,
        params?: Record<string, Primitive | Primitive[]>,
        options?: Partial<PagerConfig<T>>
    ) {
        super(
            async () => {
                const page = await koitoApi.get<Koito.Page>(path, {
                    ...params,
                    page: this.#pageNumber,
                });
                this.#pageNumber = page.current_page + 1;
                return {
                    items: createMediaObjects(page.items),
                    total: page.total_record_count,
                    atEnd: !page.has_next_page,
                };
            },
            {pageSize: 100, ...options}
        );
    }
}
