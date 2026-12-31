import React, {memo, useCallback, useEffect, useRef, useState} from 'react';
import {EMPTY, filter, interval, merge, switchMap, takeUntil, tap, timer} from 'rxjs';
import MediaType from 'types/MediaType';
import PlaybackType from 'types/PlaybackType';
import {isMiniPlayer} from 'utils';
import {getServiceFromSrc} from 'services/mediaServices';
import fonts, {loadFont} from 'services/theme/fonts';
import mediaPlayback from 'services/mediaPlayback';
import observeNearEnd from 'services/mediaPlayback/observeNearEnd';
import miniPlayer from 'services/mediaPlayback/miniPlayer';
import useBaseFontSize from 'hooks/useBaseFontSize';
import useCurrentTrack from 'hooks/useCurrentTrack';
import useCurrentVisualizer from 'hooks/useCurrentVisualizer';
import useIsFullscreen from 'hooks/useIsFullscreen';
import useMiniPlayerActive from 'hooks/useMiniPlayerActive';
import useMouseBusy from 'hooks/useMouseBusy';
import useOnResize from 'hooks/useOnResize';
import usePaused from 'hooks/usePaused';
import useVisualizerSettings from 'hooks/useVisualizerSettings';
import Interstitial from './Interstitial';
import Players from './Players';
import ProgressBar from './ProgressBar';
import VisualizerControls from './VisualizerControls';
import useLoadingState from './useLoadingState';
import './Media.scss';

export default memo(function Media() {
    const ref = useRef<HTMLDivElement>(null);
    const [style, setStyle] = useState<React.CSSProperties>({});
    const [showTrackInfo, setShowTrackInfo] = useState(false);
    const baseFontSize = useBaseFontSize();
    const {fontName, fullscreenProgress, provider, trackInfoInterval} = useVisualizerSettings();
    const miniPlayerActive = useMiniPlayerActive();
    const isFullscreen = useIsFullscreen();
    const track = useCurrentTrack();
    const isPlayingVideo = track?.mediaType === MediaType.Video;
    const visualizer = useCurrentVisualizer();
    const noVisualizer = !visualizer || visualizer.providerId === 'none';
    const loadingState = useLoadingState();
    const iframePlayback =
        track?.playbackType === PlaybackType.IFrame
            ? getServiceFromSrc(track)?.iframeAudioPlayback
            : undefined;
    const isShowingCoverArt =
        !isPlayingVideo &&
        (visualizer?.providerId === 'coverart' ||
            (provider !== 'none' &&
                iframePlayback?.showContent &&
                iframePlayback.isCoverArt &&
                loadingState !== 'loading'));
    const isIdle = !useMouseBusy(ref.current, 4000);
    const paused = usePaused();
    const trackInfoId =
        loadingState === 'loaded' && !isShowingCoverArt && !paused && !isPlayingVideo
            ? track?.id
            : undefined;

    useEffect(() => {
        setShowTrackInfo(false);
        if (trackInfoId) {
            // Show track info overlay every n seconds (defined by settings).
            // Also show track info seven seconds before the end.
            // Don't show the scheduled overlay if it's too close to the end.
            const onNearEnd = (time: number) =>
                observeNearEnd(mediaPlayback, time).pipe(filter((nearEnd) => nearEnd));
            const interval$ = trackInfoInterval
                ? interval(trackInfoInterval * 1000).pipe(takeUntil(onNearEnd(17)))
                : EMPTY;
            const subscription = merge(interval$, onNearEnd(7))
                .pipe(
                    tap(() => setShowTrackInfo(true)),
                    switchMap(() => timer(5_000)),
                    tap(() => setShowTrackInfo(false))
                )
                .subscribe();
            return () => subscription.unsubscribe();
        }
    }, [trackInfoId, trackInfoInterval]);

    useEffect(() => {
        const style = ref.current!.style;
        const font = fonts.find((font) => font.name === fontName);
        if (font) {
            loadFont(font);
            style.setProperty('--visualizer-font-family', font.value);
        } else {
            style.removeProperty('--visualizer-font-family');
        }
    }, [fontName]);

    useOnResize(ref, ({width, height}) => {
        setStyle({
            fontSize: `${Math.max(Math.sqrt(width * height) * 0.03, baseFontSize)}px`,
        });
        mediaPlayback.resize(width, height);
    });

    const handleDoubleClick = useCallback(() => {
        if (isFullscreen) {
            document.exitFullscreen();
        } else if (!miniPlayer.closed) {
            miniPlayer.focus();
        } else {
            ref.current!.requestFullscreen();
        }
    }, [isFullscreen]);

    const toggleFullscreen = useCallback(() => {
        if (isFullscreen) {
            document.exitFullscreen();
        } else {
            ref.current!.requestFullscreen();
        }
    }, [isFullscreen]);

    return (
        <div
            className={`panel media ${paused ? 'paused' : ''} ${loadingState} ${
                isPlayingVideo ? 'is-playing-video' : 'is-playing-audio'
            } ${noVisualizer ? 'no-visualizer' : ''}  ${
                isShowingCoverArt ? 'is-showing-cover-art' : ''
            } ${isIdle ? 'idle' : ''} ${
                isFullscreen || isMiniPlayer ? 'fullscreen' : ''
            } ${miniPlayerActive ? 'mini-player-active' : ''} ${showTrackInfo ? 'show-track-info' : ''}`}
            id="media"
            onDoubleClick={handleDoubleClick}
            style={style}
            ref={ref}
        >
            <Players />
            <Interstitial />
            {(isFullscreen || isMiniPlayer) && fullscreenProgress ? <ProgressBar /> : null}
            <VisualizerControls fullscreen={isFullscreen} onFullscreenToggle={toggleFullscreen} />
        </div>
    );
});
