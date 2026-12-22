import FilterType from 'types/FilterType';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import MediaFilter from 'types/MediaFilter';
import MediaItem from 'types/MediaItem';
import MediaListLayout from 'types/MediaListLayout';
import MediaServiceId from 'types/MediaServiceId';
import MediaSource, {MediaSourceItems} from 'types/MediaSource';
import Pager from 'types/Pager';
import {titleCompare} from 'services/metadata';
import countriesMap from 'services/metadata/countries';
import SimplePager from 'services/pagers/SimplePager';
import radioBrowserInfoApi from './radioBrowserInfoApi';
import RadioBrowserInfoPager from './RadioBrowserInfoPager';

const serviceId: MediaServiceId = 'internet-radio';

const radioBrowserInfoStationsLayout: Partial<MediaListLayout> = {
    card: {
        h1: 'Name',
        h2: 'Genre',
        h3: 'Country',
        data: 'Badges',
    },
    details: ['Name', 'Country', 'Genre', 'BitRate'],
};

const radioBrowserInfoStations: MediaSourceItems<MediaItem> = {
    layout: radioBrowserInfoStationsLayout,
};

export const radioBrowserInfoSearch: MediaSource<MediaItem> = {
    id: `${serviceId}/radio-browser.info/search`,
    title: 'Search',
    icon: 'search',
    itemType: ItemType.Media,
    linearType: LinearType.Station,
    filterType: FilterType.ByCountry,
    searchable: true,
    searchPlaceholder: 'Search radio-browser.info',
    primaryItems: radioBrowserInfoStations,

    search(country?: MediaFilter): Pager<MediaItem> {
        if (country) {
            return new RadioBrowserInfoPager(async (offset, limit) => {
                const items = await radioBrowserInfoApi.search(
                    country.q || '',
                    country.id,
                    offset,
                    limit
                );
                return {items};
            });
        } else {
            return new SimplePager();
        }
    },
};

export async function getRadioBrowserInfoFilters(
    filterType: FilterType
): Promise<readonly MediaFilter[]> {
    switch (filterType) {
        case FilterType.ByCountry: {
            const countries = await radioBrowserInfoApi.getCountries();
            const filters = countries
                .map((country) => ({
                    id: country.iso_3166_1,
                    title:
                        countriesMap.get(country.iso_3166_1) || country.name || country.iso_3166_1,
                    count: country.stationcount,
                }))
                .sort((a, b) => titleCompare(a.title, b.title));
            filters.unshift({
                id: '',
                title: '(all)',
                count: 0,
            });
            return filters;
        }

        default:
            throw Error('Not supported');
    }
}
