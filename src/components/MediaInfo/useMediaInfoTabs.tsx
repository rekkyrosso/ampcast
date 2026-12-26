import React, {useMemo} from 'react';
import MediaObject from 'types/MediaObject';
import Scrollable from 'components/Scrollable';
import {TabItem} from 'components/TabList';
import MediaDetails from './MediaDetails';
import MediaInfo from './MediaInfo';
import {MediaInfoTabsProps} from './MediaInfoTabs';
import useActiveItem from './useActiveItem';

export default function useMediaInfoTabs<T extends MediaObject>({
    item,
    scrobblingOptions,
    scrollable,
}: MediaInfoTabsProps<T>): TabItem[] {
    const activeItem = useActiveItem(item, true);

    return useMemo(() => {
        const mediaInfo = <MediaInfo item={activeItem} scrobblingOptions={scrobblingOptions} />;
        return [
            {
                tab: 'Info',
                panel: scrollable ? <Scrollable>{mediaInfo}</Scrollable> : mediaInfo,
                id: 'info',
            },
            {
                tab: 'Details',
                panel: <MediaDetails item={activeItem} />,
                id: 'details',
            },
        ];
    }, [activeItem, scrobblingOptions, scrollable]);
}
