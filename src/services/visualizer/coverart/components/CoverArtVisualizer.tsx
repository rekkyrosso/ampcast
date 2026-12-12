import React, {useEffect, useMemo, useRef, useState} from 'react';
import LinearType from 'types/LinearType';
import MediaType from 'types/MediaType';
import PlaylistItem from 'types/PlaylistItem';
import type CovertArtController from '../CovertArtController';
import audio from 'services/audio';
import {Thumbnail} from 'components/MediaInfo';
import usePrevious from 'hooks/usePrevious';
import coverart from '../coverart';
import CurrentlyPlaying from './CurrentlyPlaying';
import useCoverArtItems from './useCoverArtItems';
import './CoverArtVisualizer.scss';

export default function CoverArtVisualizer() {
    const ref = useRef<HTMLDivElement>(null);
    const player = useMemo(() => coverart.createPlayer(audio) as CovertArtController, []);
    const [hidden, setHidden] = useState(true);
    const {current: currentTrack, next: nextTrack} = useCoverArtItems();
    const item = currentTrack?.mediaType === MediaType.Video ? null : currentTrack;
    const [currentIndex, setCurrentIndex] = useState<0 | 1 | -1>(-1);
    const [item0, setItem0] = useState<PlaylistItem | null>(null);
    const [item1, setItem1] = useState<PlaylistItem | null>(null);
    const isItem0 = currentIndex === 0;
    const isItem1 = currentIndex === 1;
    const currentId = item?.id || '';
    const prevId = usePrevious(currentId);
    const changedTrack = (prevId !== undefined && currentId !== prevId) || currentIndex === -1;
    const isPlayingTrack = item && (!item.linearType || item.linearType === LinearType.MusicTrack);

    useEffect(() => {
        if (currentIndex !== -1) {
            player.currentIndex = currentIndex;
        }
    }, [player, currentIndex]);

    useEffect(() => {
        player.beatsStyle = isPlayingTrack ? 'beats' : 'wave';
    }, [player, isPlayingTrack]);

    useEffect(() => {
        player.appendTo(ref.current!);
        const subscription = player.observeHidden().subscribe(setHidden);
        return () => subscription.unsubscribe();
    }, [player]);

    useEffect(() => {
        if (changedTrack) {
            if (currentIndex === 0) {
                setItem1(item);
                setCurrentIndex(1);
            } else {
                setItem0(item);
                setCurrentIndex(0);
            }
        } else {
            if (currentIndex === 0) {
                setItem0(item);
            } else {
                setItem1(item);
            }
        }
    }, [item, changedTrack, currentIndex]);

    return (
        <div className="visualizer-coverart visualizer" hidden={hidden} ref={ref}>
            {hidden ? null : (
                <>
                    <CurrentlyPlaying
                        item={item0}
                        player={player?.player0}
                        hidden={!isItem0}
                        key="item0"
                    />
                    <CurrentlyPlaying
                        item={item1}
                        player={player?.player1}
                        hidden={!isItem1}
                        key="item1"
                    />
                    {/* Preload next item thumbnail */}
                    {nextTrack ? (
                        <div hidden>
                            <Thumbnail item={nextTrack} size={800} extendedSearch />
                        </div>
                    ) : null}
                </>
            )}
        </div>
    );
}
