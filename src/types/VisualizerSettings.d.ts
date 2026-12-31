import VisualizerProviderId from './VisualizerProviderId';
import Visualizer from './Visualizer';

export type Randomness = Readonly<Record<VisualizerProviderId, number>>;

export default interface VisualizerSettings {
    provider: VisualizerProviderId | 'favorites' | 'random';
    fallbackProvider: Extract<VisualizerProviderId, 'none' | 'coverart'>;
    fontName: string;
    ambientVideoBeats: boolean;
    ambientVideoSource: string;
    useAmbientVideoSource: boolean;
    ampshaderTransitionDelay: number;
    ampshaderTransitionDuration: number;
    ampshaderTransparency: boolean;
    butterchurnTransitionDelay: number;
    butterchurnTransitionDuration: number;
    butterchurnTransparency: boolean;
    coverArtAnimatedBackground: boolean;
    coverArtBeats: boolean;
    coverArtLyrics: boolean;
    fullscreenProgress: boolean;
    lockedVisualizer: Pick<Visualizer, 'providerId' | 'name'> | null;
    randomness: Randomness;
    spotifyAnalyserEnabled: boolean;
    trackInfoInterval: number;
}
