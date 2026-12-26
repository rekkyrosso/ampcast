import {Primitive} from 'type-fest';
import MediaObject from 'types/MediaObject';
import {PagerConfig} from 'types/Pager';
import SequentialPager from 'services/pagers/SequentialPager';
import malojaApi from './malojaApi';
import {createMediaObjects} from './malojaUtils';

export default class MalojaPager<T extends MediaObject> extends SequentialPager<T> {
    #pageNumber = 0;

    constructor(
        path: string,
        params?: Record<string, Primitive | Primitive[]>,
        options?: Partial<PagerConfig<T>>
    ) {
        super(
            async (pageSize) => {
                const {list} = await malojaApi.get<Maloja.Page>(path, {
                    ...params,
                    page: this.#pageNumber,
                    perpage: pageSize,
                });
                this.#pageNumber++;
                return {items: createMediaObjects(list)};
            },
            {pageSize: 100, ...options}
        );
    }
}
