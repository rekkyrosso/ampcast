import type {Observable} from 'rxjs';
import {map, startWith} from 'rxjs';
import VisualizerProviderId from 'types/VisualizerProviderId';
import VisualizerSettings, {Randomness} from 'types/VisualizerSettings';
import {browser, LiteStorage} from 'utils';

const defaultRandomness: Randomness = {
    none: 0,
    ambientvideo: 0,
    ampshader: 15,
    audiomotion: 4,
    butterchurn: 80,
    coverart: 1,
    waveform: 0,
};

const storage = new LiteStorage('visualizer/settings');

const visualizerSettings: VisualizerSettings = {
    get ambientVideoSource(): string {
        return storage.getString('ambientVideoSource');
    },

    set ambientVideoSource(source: string) {
        storage.setString('ambientVideoSource', source);
    },

    get ambientVideoBeats(): boolean {
        return storage.getBoolean('ambientVideoBeats', true);
    },

    set ambientVideoBeats(enabled: boolean) {
        storage.setBoolean('ambientVideoBeats', enabled);
    },

    get useAmbientVideoSource(): boolean {
        return storage.getBoolean('useAmbientVideoSource');
    },

    set useAmbientVideoSource(enabled: boolean) {
        storage.setBoolean('useAmbientVideoSource', enabled);
    },

    get ampshaderTransitionDelay(): number {
        return storage.getNumber('ampshaderTransitionDelay', 90);
    },

    set ampshaderTransitionDelay(delay: number) {
        storage.setNumber('ampshaderTransitionDelay', delay);
    },

    get ampshaderTransitionDuration(): number {
        return storage.getNumber('ampshaderTransitionDuration', 5.5);
    },

    set ampshaderTransitionDuration(duration: number) {
        storage.setNumber('ampshaderTransitionDuration', duration);
    },

    get ampshaderTransparency(): boolean {
        return storage.getBoolean('ampshaderTransparency', true);
    },

    set ampshaderTransparency(enabled: boolean) {
        storage.setBoolean('ampshaderTransparency', enabled);
    },

    get butterchurnTransitionDelay(): number {
        return storage.getNumber('butterchurnTransitionDelay', 90);
    },

    set butterchurnTransitionDelay(delay: number) {
        storage.setNumber('butterchurnTransitionDelay', delay);
    },

    get butterchurnTransitionDuration(): number {
        return storage.getNumber('butterchurnTransitionDuration', 5.5);
    },

    set butterchurnTransitionDuration(duration: number) {
        storage.setNumber('butterchurnTransitionDuration', duration);
    },

    get butterchurnTransparency(): boolean {
        return storage.getBoolean('butterchurnTransparency', true);
    },

    set butterchurnTransparency(enabled: boolean) {
        storage.setBoolean('butterchurnTransparency', enabled);
    },

    get coverArtAnimatedBackground(): boolean {
        return storage.getBoolean('coverArtAnimatedBackground', true);
    },

    set coverArtAnimatedBackground(enabled: boolean) {
        storage.setBoolean('coverArtAnimatedBackground', enabled);
    },

    get coverArtBeats(): boolean {
        return storage.getBoolean('coverArtBeats', true);
    },

    set coverArtBeats(enabled: boolean) {
        storage.setBoolean('coverArtBeats', enabled);
    },

    get coverArtLyrics(): boolean {
        return storage.getBoolean('coverArtLyrics', true);
    },

    set coverArtLyrics(enabled: boolean) {
        storage.setBoolean('coverArtLyrics', enabled);
    },

    get fallbackProvider(): Extract<VisualizerProviderId, 'none' | 'coverart'> {
        return storage.getString('fallbackProvider', 'coverart');
    },

    set fallbackProvider(provider: Extract<VisualizerProviderId, 'none' | 'coverart'>) {
        storage.setString('fallbackProvider', provider);
    },

    get fontName(): string {
        return storage.getString('fontName');
    },

    set fontName(fontName: string) {
        storage.setString('fontName', fontName);
    },

    get fullscreenProgress(): boolean {
        return storage.getBoolean('fullscreenProgress');
    },

    set fullscreenProgress(enabled: boolean) {
        storage.setBoolean('fullscreenProgress', enabled);
    },

    get lockedVisualizer(): VisualizerSettings['lockedVisualizer'] {
        return storage.getJson('lockedVisualizer');
    },

    set lockedVisualizer(visualizer: VisualizerSettings['lockedVisualizer']) {
        if (visualizer) {
            const {providerId, name} = visualizer;
            storage.setJson('lockedVisualizer', {providerId, name});
        } else {
            storage.removeItem('lockedVisualizer');
        }
    },

    get provider(): VisualizerSettings['provider'] {
        return storage.getString('provider') || 'random';
    },

    set provider(provider: VisualizerSettings['provider']) {
        if (provider !== this.provider) {
            storage.removeItem('lockedVisualizer');
            storage.setString('provider', provider);
        }
    },

    get randomness(): Randomness {
        return {
            ...defaultRandomness,
            ...storage.getJson('randomness', defaultRandomness),
        };
    },

    set randomness(randomness: Randomness) {
        storage.setJson('randomness', randomness);
    },

    get spotifyAnalyserEnabled(): boolean {
        // https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api
        // ampcast.app is exempt from these changes.
        return browser.isAmpcastApp; // Electron version can use system audio.
    },

    set spotifyAnalyserEnabled(_: boolean) {
        // Not writable.
    },

    get trackInfoInterval(): number {
        return storage.getNumber('trackInfoInterval', 60);
    },

    set trackInfoInterval(interval: number) {
        storage.setNumber('trackInfoInterval', interval);
    },
};

export default visualizerSettings;

export function observeVisualizerSettings(): Observable<Readonly<VisualizerSettings>> {
    return storage.observeChange().pipe(
        startWith(undefined),
        map(() => ({...visualizerSettings}))
    );
}
