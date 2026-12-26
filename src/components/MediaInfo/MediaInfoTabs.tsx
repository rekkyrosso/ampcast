import React from 'react';
import MediaObject from 'types/MediaObject';
import TabList from 'components/TabList';
import {MediaInfoProps} from './MediaInfo';
import useMediaInfoTabs from './useMediaInfoTabs';
import './MediaInfoTabs.scss';

export interface MediaInfoTabsProps<T extends MediaObject> extends MediaInfoProps<T> {
    scrollable?: boolean;
}

export default function MediaInfoTabs<T extends MediaObject>(props: MediaInfoTabsProps<T>) {
    const tabs = useMediaInfoTabs(props);

    return <TabList className="media-info-tabs" items={tabs} label="Media info" />;
}
