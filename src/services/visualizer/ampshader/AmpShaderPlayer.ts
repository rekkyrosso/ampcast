import type {Observable} from 'rxjs';
import {distinctUntilChanged, map, Subject, tap} from 'rxjs';
import Color from 'colorjs.io';
import AudioManager from 'types/AudioManager';
import {AmpShaderVisualizer} from 'types/Visualizer';
import {isFullscreenMedia, Logger} from 'utils';
import theme from 'services/theme';
import visualizerSettings, {
    observeVisualizerSettings,
} from 'services/visualizer/visualizerSettings';
import AbstractVisualizerPlayer from '../AbstractVisualizerPlayer';
import fragmentShaderHeader from './fragmentShaderHeader.frag';
import vertexShaderSrc from './vertexShaderSrc.frag';

// Based on:
//   https://noisehack.com/build-music-visualizer-web-audio-api/
//   https://github.com/chipweinberger/ShaderToyLite.js
//   https://github.com/wrennly/react-shadertoy

export interface AmpShaderRenderPasses {
    readonly image: RenderPass;
    readonly bufferA?: RenderPass;
    readonly bufferB?: RenderPass;
    readonly bufferC?: RenderPass;
    readonly bufferD?: RenderPass;
    readonly common?: string;
}

export interface RenderPass {
    readonly code: string;
    readonly iChannel0?: string;
    readonly iChannel1?: string;
    readonly iChannel2?: string;
    readonly iChannel3?: string;
}

interface CompiledRenderPass {
    readonly name: string;
    readonly program: WebGLProgram;
    readonly uniforms: {
        readonly iResolution: WebGLUniformLocation;
        readonly iTime: WebGLUniformLocation;
        readonly iTimeDelta: WebGLUniformLocation;
        readonly iFrame: WebGLUniformLocation;
        readonly iChannelTime: WebGLUniformLocation;
        readonly iChannelResolution: WebGLUniformLocation;
        readonly iChannel0: WebGLUniformLocation;
        readonly iChannel1: WebGLUniformLocation;
        readonly iChannel2: WebGLUniformLocation;
        readonly iChannel3: WebGLUniformLocation;
        readonly iDate: WebGLUniformLocation;
        readonly iMouse: WebGLUniformLocation;
        readonly iSampleRate: WebGLUniformLocation;
        // AmpShader extensions.
        readonly iBackgroundColor: WebGLUniformLocation;
        readonly iColor: WebGLUniformLocation;
        readonly iFrameColor: WebGLUniformLocation;
        readonly iBlackColor: WebGLUniformLocation;
    };
    readonly iChannels: readonly string[];
    readonly audioTexture?: WebGLTexture;
    readonly textureA?: WebGLTexture;
    readonly textureB?: WebGLTexture;
    readonly frameBuffer?: WebGLFramebuffer;
    flip: boolean;
}

export default class AmpShaderPlayer extends AbstractVisualizerPlayer<AmpShaderVisualizer> {
    private readonly logger?: Logger;
    private readonly analyser: AnalyserNode;
    private readonly source: AudioNode;
    private readonly canvas = document.createElement('canvas');
    private readonly offscreenCanvas: OffscreenCanvas | HTMLCanvasElement;
    private readonly gl: WebGL2RenderingContext | null = null;
    private readonly parallelCompiler: KHR_parallel_shader_compile | null = null;
    private readonly outputGl: CanvasRenderingContext2D;
    private readonly error$ = new Subject<unknown>();
    private animationFrameId = 0;
    private compileFrameId = 0;
    private compiled: CompiledRenderPass[] = [];
    private readonly music = new Uint8Array(1024);
    private startTime = 0;
    private lastRendered = 0;
    private frame = 0;
    private currentVisualizer: AmpShaderVisualizer | null = null;
    private shaderError: Error | null = null;
    #backgroundColor = '';
    #color = '';

    constructor({context, source}: AudioManager, name = '') {
        super('ampshader');

        if (name === 'visualizer-ampshader') {
            this.logger = new Logger('AmpShaderPlayer');
        }

        this.source = source;
        this.analyser = context.createAnalyser();
        this.analyser.fftSize = 1024;

        this.canvas.className = `${name} visualizer`;
        this.canvas.hidden = true;
        this.outputGl = this.canvas.getContext('2d')!;

        if (window.OffscreenCanvas) {
            this.offscreenCanvas = new OffscreenCanvas(300, 150);
        } else {
            this.offscreenCanvas = document.createElement('canvas');
        }

        const gl = (this.gl = this.offscreenCanvas.getContext('webgl2', {
            alpha: false,
            antialias: false,
            depth: false,
            powerPreference: 'high-performance',
            premultipliedAlpha: false,
            preserveDrawingBuffer: true,
            stencil: false,
        }));

        if (gl) {
            gl.getExtension('OES_texture_float_linear');
            gl.getExtension('OES_texture_half_float_linear');
            gl.getExtension('EXT_texture_filter_anisotropic');
            gl.getExtension('EXT_color_buffer_float');
            this.parallelCompiler = gl.getExtension('KHR_parallel_shader_compile');
        }

        observeVisualizerSettings()
            .pipe(
                map((settings) => settings.ampshaderTransparency),
                distinctUntilChanged(),
                tap(() => this.toggleOpacity())
            )
            .subscribe(this.logger);
    }

    get hidden(): boolean {
        return !!this.canvas.hidden;
    }

    set hidden(hidden: boolean) {
        if (this.canvas.hidden !== hidden) {
            this.canvas.hidden = hidden;
            if (hidden) {
                this.logger?.log('disconnect');
                this.cancelAnimation();
                this.source.disconnect(this.analyser);
            } else {
                this.logger?.log('connect');
                this.source.connect(this.analyser);
                if (!this.animationFrameId) {
                    this.render();
                }
            }
        }
    }

    observeError(): Observable<unknown> {
        return this.error$;
    }

    appendTo(parentElement: HTMLElement): void {
        parentElement.append(this.canvas);
    }

    load(visualizer: AmpShaderVisualizer): void {
        this.logger?.log('load', visualizer.name);
        if (visualizer.name !== this.currentVisualizer?.name) {
            this.currentVisualizer = visualizer;
            this.cancelAnimation();
            this.compile(visualizer.renderPasses);
            this.toggleOpacity();
        }
    }

    play(): void {
        this.logger?.log('play');
        if (!this.animationFrameId) {
            if (this.shaderError) {
                this.error$.next(this.shaderError);
            } else {
                this.render();
            }
        }
    }

    pause(): void {
        this.logger?.log('pause');
        this.cancelAnimation();
    }

    stop(): void {
        this.logger?.log('stop');
        this.cancelAnimation();
        this.clear();
        this.startTime = 0;
        this.lastRendered = 0;
        this.frame = 0;
    }

    resize(width: number, height: number): void {
        width = Math.ceil(width);
        height = Math.ceil(height);
        this.canvas.width = width;
        this.canvas.height = height;
        this.offscreenCanvas.width = width;
        this.offscreenCanvas.height = height;
        const gl = this.gl;
        if (gl) {
            this.compiled.forEach((compiled) => {
                if (compiled.name !== 'image') {
                    this.resizeTexture(compiled.textureA!);
                    this.resizeTexture(compiled.textureB!);
                }
            });
            gl.viewport(0, 0, width, height);
            if (this.animationFrameId) {
                this.renderFrame();
            }
        }
    }

    get backgroundColor(): string {
        return this.#backgroundColor || (this.forceDarkTheme ? '#1f1f1f' : theme.backgroundColor);
    }

    set backgroundColor(backgroundColor: string) {
        this.#backgroundColor = backgroundColor;
    }

    get blackColor(): string {
        return this.forceDarkTheme ? '#000000' : theme.black;
    }

    get color(): string {
        return this.#color || (this.forceDarkTheme ? '#ebebeb' : theme.textColor);
    }

    set color(color: string) {
        this.#color = color;
    }

    private get currentDate(): [number, number, number, number] {
        const date = new Date();
        return [
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
            date.getHours() * 3600 +
                date.getMinutes() * 60 +
                date.getSeconds() +
                date.getMilliseconds() * 0.001,
        ];
    }

    private get forceDarkTheme(): boolean {
        return theme.isLight && isFullscreenMedia();
    }

    private get frameColor(): string {
        return this.forceDarkTheme ? '#474747' : theme.frameColor;
    }

    private get hasMusic(): boolean {
        return this.compiled.some((compiled) =>
            compiled.iChannels.some((channel) => channel == 'music')
        );
    }

    private clear(): void {
        const {width, height} = this.canvas;
        this.outputGl.clearRect(0, 0, width, height);
    }

    private async compile(renderPasses: AmpShaderRenderPasses): Promise<void> {
        this.cancelAnimation();
        cancelAnimationFrame(this.compileFrameId);
        this.clear();

        const gl = this.gl;

        if (!gl) {
            this.shaderError = Error('WebGL2 not supported');
            if (this.autoplay) {
                this.error$.next(this.shaderError);
            }
            return;
        }

        this.destroy();

        try {
            const passNames: Exclude<keyof AmpShaderRenderPasses, 'common'>[] = [
                'bufferA',
                'bufferB',
                'bufferC',
                'bufferD',
                'image',
            ];

            for (const name of passNames) {
                const renderPass = renderPasses[name];
                if (renderPass) {
                    const compiled = await this.compileRenderPass(
                        name,
                        renderPass,
                        renderPasses.common
                    );
                    this.compiled.push(compiled);
                }
            }

            if (this.autoplay) {
                this.render();
            }
        } catch (err: any) {
            this.shaderError = err;
            if (this.autoplay) {
                this.error$.next(err);
            }
        }
    }

    private async compileRenderPass(
        name: string,
        renderPass: RenderPass,
        common = ''
    ): Promise<CompiledRenderPass> {
        return new Promise((resolve, reject) => {
            const gl = this.gl!;

            const vertexShader = gl.createShader(gl.VERTEX_SHADER)!;
            const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER)!;

            gl.shaderSource(vertexShader, vertexShaderSrc);
            gl.shaderSource(
                fragmentShader,
                `${fragmentShaderHeader}\n${common}\n${renderPass.code}`
            );

            gl.compileShader(vertexShader);
            gl.compileShader(fragmentShader);

            const program = gl.createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);

            const tryProgram = () => {
                if (gl.getProgramParameter(program, gl.LINK_STATUS) === true) {
                    this.createQuadBuffer();

                    const position = gl.getAttribLocation(program, 'as_Position');
                    gl.enableVertexAttribArray(position);
                    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

                    const uniforms = {
                        iBackgroundColor: gl.getUniformLocation(program, 'iBackgroundColor')!,
                        iBlackColor: gl.getUniformLocation(program, 'iBlackColor')!,
                        iColor: gl.getUniformLocation(program, 'iColor')!,
                        iFrameColor: gl.getUniformLocation(program, 'iFrameColor')!,
                        iResolution: gl.getUniformLocation(program, 'iResolution')!,
                        iTime: gl.getUniformLocation(program, 'iTime')!,
                        iTimeDelta: gl.getUniformLocation(program, 'iTimeDelta')!,
                        iFrame: gl.getUniformLocation(program, 'iFrame')!,
                        iChannelTime: gl.getUniformLocation(program, 'iChannelTime[0]')!,
                        iChannelResolution: gl.getUniformLocation(
                            program,
                            'iChannelResolution[0]'
                        )!,
                        iChannel0: gl.getUniformLocation(program, 'iChannel0')!,
                        iChannel1: gl.getUniformLocation(program, 'iChannel1')!,
                        iChannel2: gl.getUniformLocation(program, 'iChannel2')!,
                        iChannel3: gl.getUniformLocation(program, 'iChannel3')!,
                        iDate: gl.getUniformLocation(program, 'iDate')!,
                        iMouse: gl.getUniformLocation(program, 'iMouse')!,
                        iSampleRate: gl.getUniformLocation(program, 'iSampleRate')!,
                    };

                    let textureA: WebGLTexture | undefined;
                    let textureB: WebGLTexture | undefined;
                    let frameBuffer: WebGLFramebuffer | undefined;
                    let audioTexture: WebGLTexture | undefined;

                    const iChannels: string[] = [];
                    for (let i = 0; i < 4; i++) {
                        const channel = renderPass[`iChannel${i}` as keyof RenderPass] as string;
                        if (/^(buffer[ABCD]|music)$/.test(channel)) {
                            iChannels[i] = channel;
                            if (channel == 'music') {
                                audioTexture = this.createAudioTexture();
                            }
                        }
                    }

                    if (name !== 'image') {
                        textureA = this.createTexture();
                        textureB = this.createTexture();
                        frameBuffer = this.createFrameBuffer(textureA);
                    }

                    gl.deleteShader(vertexShader);
                    gl.deleteShader(fragmentShader);

                    resolve({
                        name,
                        program,
                        uniforms,
                        iChannels,
                        textureA,
                        textureB,
                        frameBuffer,
                        audioTexture,
                        flip: false,
                    });
                } else {
                    try {
                        gl.deleteShader(vertexShader);
                        gl.deleteShader(fragmentShader);
                    } catch (err) {
                        this.logger?.warn(err);
                    }
                    const info = gl.getProgramInfoLog(program);
                    reject(Error(`Could not create shader:\n${info}`));
                }
            };

            if (this.parallelCompiler) {
                const checkCompiled = () => {
                    if (
                        gl.getProgramParameter(
                            program,
                            this.parallelCompiler!.COMPLETION_STATUS_KHR
                        ) === true
                    ) {
                        tryProgram();
                    } else {
                        this.compileFrameId = requestAnimationFrame(checkCompiled);
                    }
                };
                this.compileFrameId = requestAnimationFrame(checkCompiled);
            } else {
                tryProgram();
            }
        });
    }

    private createQuadBuffer(): void {
        const gl = this.gl!;
        const quadBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
        );
    }

    private createTexture(): WebGLTexture {
        const gl = this.gl!;
        const texture = gl.createTexture();
        this.resizeTexture(texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return texture;
    }

    private createAudioTexture(): WebGLTexture {
        const gl = this.gl!;
        const texture = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 2, 0, gl.RED, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return texture;
    }

    private resizeTexture(texture: WebGLTexture): void {
        const gl = this.gl!;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA32F,
            gl.canvas.width,
            gl.canvas.height,
            0,
            gl.RGBA,
            gl.FLOAT,
            null
        );
    }

    private createFrameBuffer(texture: WebGLTexture): WebGLFramebuffer {
        const gl = this.gl!;
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return framebuffer;
    }

    private render(): void {
        if (this.autoplay && !this.hidden) {
            if (!this.animationFrameId && this.startTime) {
                const now = performance.now();
                const elapsedTime = this.lastRendered - this.startTime;
                this.startTime = now - elapsedTime;
                this.lastRendered = now;
            }
            this.renderFrame();
            this.animationFrameId = requestAnimationFrame(() => this.render());
        } else {
            this.animationFrameId = 0;
        }
    }

    private renderFrame(): void {
        const gl = this.gl;
        if (gl && this.compiled.length > 0) {
            const now = performance.now();
            if (!this.startTime) {
                this.startTime = now;
            }
            const time = (now - this.startTime) / 1000;
            const timeDelta = this.frame ? (now - this.lastRendered) / 1000 : 0;
            const resolution: [number, number, number] = [gl.canvas.width, gl.canvas.height, 1.0];
            const resolutions = [resolution, resolution, resolution, resolution].flat();

            this.updateMusicData();

            this.compiled.forEach((compiled) => {
                const {
                    program,
                    uniforms,
                    iChannels,
                    frameBuffer,
                    audioTexture,
                    textureA,
                    textureB,
                    flip,
                } = compiled;

                if (frameBuffer) {
                    const texture = flip ? textureB : textureA;
                    gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
                    gl.framebufferTexture2D(
                        gl.FRAMEBUFFER,
                        gl.COLOR_ATTACHMENT0,
                        gl.TEXTURE_2D,
                        texture!,
                        0
                    );
                }

                gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer || null);

                for (let i = 0; i < 4; i++) {
                    const channel = iChannels[i];
                    if (channel === 'music') {
                        gl.activeTexture(gl.TEXTURE0 + i);
                        gl.bindTexture(gl.TEXTURE_2D, audioTexture!);
                        gl.texSubImage2D(
                            gl.TEXTURE_2D,
                            0,
                            0,
                            0,
                            512,
                            2,
                            gl.RED,
                            gl.UNSIGNED_BYTE,
                            this.music
                        );

                        resolutions[3 * i] = 512;
                        resolutions[3 * i + 1] = 2;
                        resolutions[3 * i + 2] = 1;
                    } else if (channel) {
                        const compiled = this.compiled.find(
                            (compiled) => compiled.name === channel
                        );
                        if (compiled) {
                            const texture = compiled.flip ? compiled.textureA : compiled.textureB;
                            gl.activeTexture(gl.TEXTURE0 + i);
                            gl.bindTexture(gl.TEXTURE_2D, texture!);
                        }
                    }
                }

                gl.useProgram(program);

                gl.uniform3f(uniforms.iResolution, ...resolution);
                gl.uniform1f(uniforms.iTime, time);
                gl.uniform1f(uniforms.iTimeDelta, timeDelta);
                gl.uniform1i(uniforms.iFrame, this.frame);
                gl.uniform1fv(uniforms.iChannelTime, new Float32Array([time, time, time, time]));
                gl.uniform3fv(uniforms.iChannelResolution, new Float32Array(resolutions));
                gl.uniform1i(uniforms.iChannel0, 0);
                gl.uniform1i(uniforms.iChannel1, 1);
                gl.uniform1i(uniforms.iChannel2, 2);
                gl.uniform1i(uniforms.iChannel3, 3);
                gl.uniform3f(uniforms.iFrameColor, ...this.toRgb(this.frameColor));
                gl.uniform3f(uniforms.iBackgroundColor, ...this.toRgb(this.backgroundColor));
                gl.uniform3f(uniforms.iBlackColor, ...this.toRgb(this.blackColor));
                gl.uniform3f(uniforms.iColor, ...this.toRgb(this.color));
                gl.uniform4f(uniforms.iDate, ...this.currentDate);
                gl.uniform3f(uniforms.iMouse, 0, 0, 0);
                gl.uniform1f(uniforms.iSampleRate, 44100);

                gl.drawArrays(gl.TRIANGLES, 0, 6);

                compiled.flip = !compiled.flip;
            });

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            this.outputGl.drawImage(this.offscreenCanvas, 0, 0);

            this.lastRendered = performance.now();
            this.frame++;
        }
    }

    private updateMusicData(): void {
        if (this.hasMusic) {
            const bufferSize = this.music.length / 2;
            const freq = new Uint8Array(bufferSize);
            const wave = new Uint8Array(bufferSize);
            this.analyser.getByteFrequencyData(freq);
            this.analyser.getByteTimeDomainData(wave);
            this.music.set(freq, 0);
            this.music.set(wave, bufferSize);
        } else {
            this.music.fill(0);
        }
    }

    private cancelAnimation(): void {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = 0;
        }
    }

    private toRgb(color: string): [number, number, number] {
        const {r, g, b} = new Color(color);
        return [r! * 255, g! * 255, b! * 255];
    }

    private toggleOpacity(): void {
        this.canvas.classList.toggle(
            'opaque',
            !visualizerSettings.ampshaderTransparency || !!this.currentVisualizer?.opaque
        );
    }

    private destroy(): void {
        const gl = this.gl;
        if (gl) {
            this.compiled.forEach((compiled) => {
                if (compiled.frameBuffer) {
                    gl.deleteFramebuffer(compiled.frameBuffer);
                }
                if (compiled.textureA) {
                    gl.deleteTexture(compiled.textureA);
                }
                if (compiled.textureB) {
                    gl.deleteTexture(compiled.textureB);
                }
                if (compiled.audioTexture) {
                    gl.deleteTexture(compiled.audioTexture);
                }
                gl.deleteProgram(compiled.program);
            });
        }

        this.compiled = [];
        this.shaderError = null;
        this.startTime = 0;
        this.lastRendered = 0;
        this.frame = 0;
    }
}
