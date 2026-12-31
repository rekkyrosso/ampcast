import type {Observable} from 'rxjs';
import {BehaviorSubject, distinctUntilChanged, map, switchMap, tap} from 'rxjs';
import {AmpShaderVisualizer, VisualizerReason} from 'types/Visualizer';
import AudioManager from 'types/AudioManager';
import {Logger} from 'utils';
import AbstractVisualizerPlayer from '../AbstractVisualizerPlayer';
import visualizerSettings, {observeVisualizerSettings} from '../visualizerSettings';
import AmpShaderPlayer from './AmpShaderPlayer';

const logger = new Logger('AmpShaderController');

export default class AmpShaderController extends AbstractVisualizerPlayer<AmpShaderVisualizer> {
    private readonly element: HTMLElement;
    private readonly player1: AmpShaderPlayer;
    private readonly player2: AmpShaderPlayer;
    private readonly player$: BehaviorSubject<AmpShaderPlayer>;
    private readonly analyser: AnalyserNode;
    private readonly source: AudioNode;
    private stopTimerId: ReturnType<typeof setTimeout> | undefined;

    constructor(audio: AudioManager) {
        super('ampshader');

        const element = (this.element = document.createElement('div'));
        element.className = 'visualizer-ampshader visualizer';
        element.hidden = true;

        const wrapper1 = document.createElement('div');
        const wrapper2 = document.createElement('div');
        wrapper1.className = 'wrapper-1';
        wrapper2.className = 'wrapper-2';

        this.source = audio.source;
        this.analyser = audio.context.createAnalyser();
        this.analyser.fftSize = 1024;

        const player1 = (this.player1 = new AmpShaderPlayer(this.analyser, 'player-1'));
        const player2 = (this.player2 = new AmpShaderPlayer(this.analyser, 'player-2'));

        player1.appendTo(wrapper1);
        player2.appendTo(wrapper2);
        element.append(wrapper1);
        element.append(wrapper2);

        this.player$ = new BehaviorSubject(player1);

        observeVisualizerSettings()
            .pipe(
                map((settings) => settings.ampshaderTransitionDuration),
                distinctUntilChanged(),
                tap((duration) =>
                    element.style.setProperty('--transition-duration', `${duration}s`)
                )
            )
            .subscribe(logger);
    }

    get autoplay(): boolean {
        return super.autoplay;
    }

    set autoplay(autoplay: boolean) {
        super.autoplay = autoplay;
        this.player1.autoplay = autoplay;
        this.player2.autoplay = autoplay;
    }

    get hidden(): boolean {
        return !!this.element.hidden;
    }

    set hidden(hidden: boolean) {
        if (this.element.hidden !== hidden) {
            this.element.hidden = hidden;
            this.currentPlayer.hidden = hidden;
            if (hidden) {
                logger.log('disconnect');
                this.source.disconnect(this.analyser);
            } else {
                logger.log('connect');
                this.source.connect(this.analyser);
            }
        }
    }

    observeError(): Observable<unknown> {
        return this.observeCurrentPlayer().pipe(switchMap((player) => player.observeError()));
    }

    appendTo(parentElement: HTMLElement): void {
        parentElement.appendChild(this.element);
    }

    load(visualizer: AmpShaderVisualizer & VisualizerReason): void {
        logger.log('load', visualizer.name);

        clearTimeout(this.stopTimerId);

        const transitionDuration =
            visualizer.reason === 'transition' ? visualizerSettings.ampshaderTransitionDuration : 0;
        this.element.style.setProperty('--transition-duration', `${transitionDuration}s`);

        const {player1, player2} = this;
        const prevPlayer = this.currentPlayer;
        const nextPlayer = prevPlayer === player1 ? player2 : player1;

        this.player$.next(nextPlayer);
        nextPlayer.hidden = this.hidden;
        nextPlayer.load(visualizer);

        const classList = this.element.classList;
        classList.toggle('player-1', nextPlayer === player1);
        classList.toggle('player-2', nextPlayer === player2);

        this.stopTimerId = setTimeout(
            () => (prevPlayer.hidden = true),
            transitionDuration * 1000 + 100
        );
    }

    play(): void {
        logger.log('play');
        this.player1.play();
        this.player2.play();
    }

    pause(): void {
        logger.log('pause');
        this.autoplay = false;
        this.player1.pause();
        this.player2.pause();
    }

    stop(): void {
        logger.log('stop');
        this.autoplay = false;
        this.player1.stop();
        this.player2.stop();
    }

    resize(width: number, height: number): void {
        this.player1.resize(width, height);
        this.player2.resize(width, height);
    }

    private get currentPlayer(): AmpShaderPlayer {
        return this.player$.value;
    }

    private observeCurrentPlayer(): Observable<AmpShaderPlayer> {
        return this.player$.pipe(distinctUntilChanged());
    }
}
