import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {SetFieldType} from 'type-fest';
import ItemType from 'types/ItemType';
import MediaObject from 'types/MediaObject';
import MediaService from 'types/MediaService';
import MediaSource from 'types/MediaSource';
import ErrorBox from 'components/Errors/ErrorBox';
import TabList, {TabItem} from 'components/TabList';
import useMediaInfoTabs from 'components/MediaInfo/useMediaInfoTabs';
import useFirstValue from 'hooks/useFirstValue';
import RelatedItems from './RelatedItems';
import RelatedPlaylists from './RelatedPlaylists';

export interface MediaObjectTabsProps<T extends MediaObject> {
    service: MediaService;
    source: MediaSource<T>;
    item: T | undefined;
    error?: unknown;
    children?: React.ReactNode;
    onSourceChange?: (source: MediaSource<any> | undefined) => void;
}

type DefaultTab = {
    defaultTab: TabItem;
};

export default function MediaObjectTabs<T extends MediaObject>({
    item,
    error,
    children,
    ...props
}: MediaObjectTabsProps<T>) {
    const initialItem = useFirstValue(item); // Prevent re-renders if the object is updated.

    const defaultTab: TabItem = useMemo(
        () => ({
            tab: 'Media',
            panel: error ? <ErrorBox error={error} reportedBy="MediaObjectBrowser" /> : children,
            id: 'media',
        }),
        [children, error]
    );

    return initialItem ? (
        <MediaObjectTabsReady {...props} item={initialItem} defaultTab={defaultTab} />
    ) : (
        <MediaObjectTabsLoading label={error ? 'Error' : 'Loading'} defaultTab={defaultTab} />
    );
}

function MediaObjectTabsReady<T extends MediaObject>({
    service,
    source,
    item,
    defaultTab,
    onSourceChange,
}: SetFieldType<MediaObjectTabsProps<T>, 'item', T> & DefaultTab) {
    const [currentSource, setCurrentSource] = useState<MediaSource<any> | undefined>(source);
    const infoTabs = useMediaInfoTabs({item, scrollable: true});

    useEffect(() => {
        onSourceChange?.(currentSource);
    }, [currentSource, onSourceChange]);

    const relatedPlaylists = useMemo(() => {
        return service.createRelatedPlaylistsSource?.(item);
    }, [service, item]);

    const relatedItems = useMemo(() => {
        const pager = service.createRelatedItemsPager?.(item);
        return pager
            ? {
                  ...source,
                  singular: false,
                  id: `${source.id}/related`,
                  sourceId: `${source.sourceId || source.id}/related`,
                  search() {
                      return pager;
                  },
              }
            : undefined;
    }, [service, source, item]);

    const tabs: TabItem[] = useMemo(() => {
        const tabs = [defaultTab];

        if (relatedPlaylists) {
            tabs.push({
                tab: 'Playlists',
                panel: (
                    <RelatedPlaylists
                        service={service}
                        source={relatedPlaylists}
                        emptyMessage={
                            item.itemType === ItemType.Media
                                ? 'Not featured on any playlists.'
                                : 'No playlists found.'
                        }
                    />
                ),
                id: 'playlists',
            });
        }
        if (relatedItems) {
            tabs.push({
                tab: 'Related',
                panel: <RelatedItems service={service} source={relatedItems} />,
                id: 'related',
            });
        }
        tabs.push(...infoTabs);
        return tabs;
    }, [service, item, defaultTab, relatedPlaylists, relatedItems, infoTabs]);

    const handleTabSelect = useCallback(
        (tabId?: string) => {
            switch (tabId) {
                case 'media':
                    setCurrentSource(source);
                    break;

                case 'playlists':
                    setCurrentSource(relatedPlaylists);
                    break;

                case 'related':
                    setCurrentSource(relatedItems);
                    break;

                default:
                    setCurrentSource(undefined);
            }
        },
        [source, relatedPlaylists, relatedItems]
    );

    return (
        <TabList
            className="media-object-tabs"
            items={tabs}
            label={item.title}
            onTabSelect={handleTabSelect}
        />
    );
}

function MediaObjectTabsLoading({defaultTab, label}: DefaultTab & {label: 'Loading' | 'Error'}) {
    const tabs: TabItem[] = useMemo(() => [defaultTab], [defaultTab]);

    return <TabList className="media-object-tabs" items={tabs} label={label} />;
}
