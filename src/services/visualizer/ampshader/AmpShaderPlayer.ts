import type {Observable} from 'rxjs';
import {distinctUntilChanged, map, Subject, tap} from 'rxjs';
import Color from 'colorjs.io';
import {AmpShaderVisualizer} from 'types/Visualizer';
import {isFullscreenMedia, Logger} from 'utils';
import theme from 'services/theme';
import visualizerSettings, {
    observeVisualizerSettings,
} from 'services/visualizer/visualizerSettings';
import AbstractVisualizerPlayer from '../AbstractVisualizerPlayer';
import {AmpShaderConfig, RenderPass, RenderState, Uniforms} from './types';
import AmpShaderCompiler from './AmpShaderCompiler';

// Based on:
//   https://noisehack.com/build-music-visualizer-web-audio-api/
//   https://github.com/chipweinberger/ShaderToyLite.js
//   https://github.com/wrennly/react-shadertoy

export default class AmpShaderPlayer extends AbstractVisualizerPlayer<AmpShaderVisualizer> {
    private readonly logger?: Logger;
    private readonly canvas = document.createElement('canvas');
    private readonly offscreenCanvas: OffscreenCanvas | HTMLCanvasElement;
    private readonly gl: WebGL2RenderingContext | null = null;
    private readonly outputGl: CanvasRenderingContext2D;
    private readonly compiler: AmpShaderCompiler | undefined;
    private readonly triVBO: WebGLBuffer | null = null;
    private readonly quadVBO: WebGLBuffer | null = null;
    private readonly music = new Uint8Array(1024);
    private readonly error$ = new Subject<unknown>();
    private currentVisualizer: AmpShaderVisualizer | undefined;
    private animationFrameId = 0;
    private renderPasses: readonly RenderPass[] = [];
    private startTime = 0;
    private lastRendered = 0;
    private frame = 0;
    private shaderError: Error | undefined;
    #backgroundColor = '';
    #color = '';

    constructor(
        private readonly analyser?: AnalyserNode,
        name = ''
    ) {
        super('ampshader');

        this.canvas.className = `${name} visualizer`;
        this.canvas.hidden = true;
        this.outputGl = this.canvas.getContext('2d')!;

        if (name) {
            this.logger = new Logger(`AmpShaderPlayer/${name}`);
        }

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

            this.compiler = new AmpShaderCompiler(gl);

            this.triVBO = this.createBuffer([-1, -1, 3, -1, -1, 3]);
            this.quadVBO = this.createBuffer([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
        }

        observeVisualizerSettings()
            .pipe(
                map((settings) => settings.ampshaderTransparency),
                distinctUntilChanged(),
                tap(() => this.toggleOpacity())
            )
            .subscribe(this.logger);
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

    get hidden(): boolean {
        return !!this.canvas.hidden;
    }

    set hidden(hidden: boolean) {
        if (this.canvas.hidden !== hidden) {
            this.canvas.hidden = hidden;
            if (hidden) {
                this.cancelAnimation();
            } else {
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
        if (visualizer.name === this.currentVisualizer?.name) {
            if (this.shaderError) {
                this.error$.next(this.shaderError);
            }
        } else {
            this.currentVisualizer = visualizer;
            this.cancelAnimation();
            this.compile(visualizer.config);
            this.toggleOpacity();
        }
    }

    play(): void {
        if (!this.animationFrameId) {
            if (this.shaderError) {
                this.error$.next(this.shaderError);
            } else {
                this.render();
            }
        }
    }

    pause(): void {
        this.cancelAnimation();
    }

    stop(): void {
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
            gl.viewport(0, 0, width, height);
            const buffers = this.buffers.filter((buffer) => !buffer.isCubemap);
            if (this.animationFrameId) {
                // Resize, then render (flips the active texture) and then resize again.
                // It needs to be in that order.
                buffers.forEach((buffer) => {
                    this.resizeTexture(buffer.flip ? buffer.textureB! : buffer.textureA!);
                });
                // Render so that the screen updates immediately when dragging the resize handle.
                this.renderFrame();
                buffers.forEach((buffer) => {
                    this.resizeTexture(buffer.flip ? buffer.textureB! : buffer.textureA!);
                });
            } else {
                // Resize the buffer textures.
                buffers.forEach((buffer) => {
                    this.resizeTexture(buffer.textureA!);
                    this.resizeTexture(buffer.textureB!);
                });
            }
        }
    }

    private get buffers(): readonly RenderPass[] {
        return this.renderPasses.filter((pass) => pass.name !== 'Image');
    }

    private get forceDarkTheme(): boolean {
        return theme.isLight && isFullscreenMedia();
    }

    private get frameColor(): string {
        return this.forceDarkTheme ? '#474747' : theme.frameColor;
    }

    private get hasMusic(): boolean {
        return this.renderPasses.some((pass) =>
            pass.iChannels.some((input) => input?.type === 'texture' && input.source === 'music')
        );
    }

    private cancelAnimation(): void {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = 0;
        }
    }

    private clear(): void {
        const {width, height} = this.canvas;
        this.outputGl.clearRect(0, 0, width, height);
    }

    private async compile(config: AmpShaderConfig): Promise<void> {
        if (!this.compiler) {
            this.shaderError = Error('WebGL2 not supported');
            if (this.autoplay) {
                this.error$.next(this.shaderError);
            }
            return;
        }

        this.reset();

        try {
            this.renderPasses = await this.compiler.compile(config);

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

    private createBuffer(srcData: readonly number[]): WebGLBuffer {
        const gl = this.gl!;
        const buffer = gl.createBuffer();
        const target = gl.ARRAY_BUFFER;
        gl.bindBuffer(target, buffer);
        gl.bufferData(target, new Float32Array(srcData), gl.STATIC_DRAW);
        gl.bindBuffer(target, null);
        return buffer;
    }

    private draw(position: number, isCubemap: boolean): void {
        const gl = this.gl!;
        gl.bindBuffer(gl.ARRAY_BUFFER, isCubemap ? this.quadVBO : this.triVBO);
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, isCubemap ? 6 : 3);
        gl.disableVertexAttribArray(position);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }

    private getCubeCorners(face: number): readonly number[] {
        const cornerA = [];
        const cornerB = [];
        const cornerC = [];
        const cornerD = [];
        const apex = [0, 0, 0];

        switch (face) {
            case 0:
                cornerA.push(1, 1, 1);
                cornerB.push(1, 1, -1);
                cornerC.push(1, -1, -1);
                cornerD.push(1, -1, 1);
                break;
            case 1:
                cornerA.push(-1, 1, -1);
                cornerB.push(-1, 1, 1);
                cornerC.push(-1, -1, 1);
                cornerD.push(-1, -1, -1);
                break;
            case 2:
                cornerA.push(-1, 1, -1);
                cornerB.push(1, 1, -1);
                cornerC.push(1, 1, 1);
                cornerD.push(-1, 1, 1);
                break;
            case 3:
                cornerA.push(-1, -1, 1);
                cornerB.push(1, -1, 1);
                cornerC.push(1, -1, -1);
                cornerD.push(-1, -1, -1);
                break;
            case 4:
                cornerA.push(-1, 1, 1);
                cornerB.push(1, 1, 1);
                cornerC.push(1, -1, 1);
                cornerD.push(-1, -1, 1);
                break;
            case 5:
                cornerA.push(1, 1, -1);
                cornerB.push(-1, 1, -1);
                cornerC.push(-1, -1, -1);
                cornerD.push(1, -1, -1);
        }

        return [...cornerA, ...cornerB, ...cornerC, ...cornerD, ...apex];
    }

    private getDate(): [number, number, number, number] {
        const today = new Date();
        return [
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
            today.getHours() * 3600 +
                today.getMinutes() * 60 +
                today.getSeconds() +
                today.getMilliseconds() * 0.001,
        ];
    }

    private render(): void {
        if (this.autoplay && !this.hidden) {
            if (!this.animationFrameId && this.startTime) {
                // Previously paused.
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
        if (this.renderPasses.length > 0) {
            const gl = this.gl!;
            const now = performance.now();
            if (!this.startTime) {
                this.startTime = now;
            }
            const resolution: [number, number, number] = [gl.canvas.width, gl.canvas.height, 1];
            const state: RenderState = {
                date: this.getDate(),
                time: (now - this.startTime) / 1000,
                timeDelta: this.frame ? (now - this.lastRendered) / 1000 : 0,
                resolution,
                channelResolution: [resolution, resolution, resolution, resolution].flat(),
            };

            this.updateMusicData();

            for (const pass of this.renderPasses) {
                this.renderPass(pass, state);
            }

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            this.outputGl.drawImage(this.offscreenCanvas, 0, 0);

            this.lastRendered = performance.now();
            this.frame++;
        }
    }

    private renderPass(pass: RenderPass, state: RenderState): void {
        const gl = this.gl!;
        const {
            program,
            position,
            uniforms,
            iChannels,
            frameBuffer,
            textureA,
            textureB,
            isCubemap,
            flip,
        } = pass;

        gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer || null);

        if (frameBuffer) {
            const texture = flip ? textureB : textureA;
            gl.framebufferTexture2D(
                gl.FRAMEBUFFER,
                gl.COLOR_ATTACHMENT0,
                isCubemap ? gl.TEXTURE_CUBE_MAP_POSITIVE_X : gl.TEXTURE_2D,
                texture!,
                0
            );
        }

        for (let i = 0; i < 4; i++) {
            const input = iChannels[i];
            if (input?.loaded) {
                gl.activeTexture(gl.TEXTURE0 + i);
                const {target, width, height} = input;
                if (input.type === 'buffer') {
                    const buffer = this.buffers.find((buffer) => buffer.name === input.name);
                    if (buffer) {
                        const texture = buffer.flip ? buffer.textureA : buffer.textureB;
                        gl.bindTexture(target, texture!);
                        input.applyTexParams();
                    }
                } else {
                    gl.bindTexture(target, input.texture);
                    if (input.source === 'music') {
                        gl.texSubImage2D(target, 0, 0, 0, width, height, gl.RED, gl.UNSIGNED_BYTE, this.music); // prettier-ignore
                    }
                }
                this.updateChannelResolution(i, state, width, height);
            }
        }

        gl.useProgram(program);

        if (isCubemap) {
            for (let i = 0; i < 6; i++) {
                const corners = this.getCubeCorners(i);
                const viewport = [0, 0, gl.canvas.width, gl.canvas.height];
                this.setUniforms(uniforms, state);
                gl.uniform3fv(uniforms.unCorners, corners);
                gl.uniform4fv(uniforms.unViewport, viewport);
                this.draw(position, isCubemap);
            }
        } else {
            this.setUniforms(uniforms, state);
            this.draw(position, isCubemap);
        }

        pass.flip = !pass.flip;
    }

    private reset(): void {
        this.cancelAnimation();
        this.clear();
        this.renderPasses = [];
        this.shaderError = undefined;
        this.startTime = 0;
        this.lastRendered = 0;
        this.frame = 0;
    }

    private resizeTexture(texture: WebGLTexture): void {
        const gl = this.gl!;
        const {width, height} = gl.canvas;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
    }

    private setUniforms(uniforms: Uniforms, state: RenderState) {
        const gl = this.gl!;
        const {date, time, timeDelta, resolution, channelResolution} = state;
        gl.uniform3f(uniforms.iResolution, ...resolution);
        gl.uniform1f(uniforms.iTime, time);
        gl.uniform1f(uniforms.iTimeDelta, timeDelta);
        gl.uniform1i(uniforms.iFrame, this.frame);
        gl.uniform1fv(uniforms.iChannelTime, new Float32Array([time, time, time, time]));
        gl.uniform3fv(uniforms.iChannelResolution, new Float32Array(channelResolution));
        gl.uniform1i(uniforms.iChannel0, 0);
        gl.uniform1i(uniforms.iChannel1, 1);
        gl.uniform1i(uniforms.iChannel2, 2);
        gl.uniform1i(uniforms.iChannel3, 3);
        gl.uniform3f(uniforms.iFrameColor, ...this.toRgb(this.frameColor));
        gl.uniform3f(uniforms.iBackgroundColor, ...this.toRgb(this.backgroundColor));
        gl.uniform3f(uniforms.iBlackColor, ...this.toRgb(this.blackColor));
        gl.uniform3f(uniforms.iColor, ...this.toRgb(this.color));
        gl.uniform4f(uniforms.iDate, ...date);
        gl.uniform4f(uniforms.iMouse, 0, 0, 0, 0);
        gl.uniform1f(uniforms.iSampleRate, 44100);
    }

    private toggleOpacity(): void {
        this.canvas.classList.toggle(
            'opaque',
            !visualizerSettings.ampshaderTransparency || !!this.currentVisualizer?.opaque
        );
    }

    private toRgb(color: string): [number, number, number] {
        const {r, g, b} = new Color(color);
        return [r! * 255, g! * 255, b! * 255];
    }

    private updateChannelResolution(
        channel: number,
        state: RenderState,
        width: number,
        height: number
    ): void {
        const channelResolution = state.channelResolution;
        channelResolution[3 * channel] = width;
        channelResolution[3 * channel + 1] = height;
        channelResolution[3 * channel + 2] = 1;
    }

    private updateMusicData(): void {
        if (this.analyser && this.hasMusic) {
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
}
