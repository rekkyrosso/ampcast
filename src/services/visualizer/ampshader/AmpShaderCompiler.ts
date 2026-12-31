import {Except} from 'type-fest';
import {Subscription, TeardownLogic, fromEvent} from 'rxjs';
import {
    AmpShaderConfig,
    BufferConfig,
    BufferInput,
    BufferName,
    FilterOption,
    IChannel,
    RenderPass,
    RenderPassConfig,
    RenderPassName,
    TextureConfig,
    TextureInput,
    TextureName,
    TextureParams,
    WrapOption,
} from './types';
import bufferMain from './bufferMain.frag';
import cubemapMain from './cubemapMain.frag';
import fragmentShaderHeader from './fragmentShaderHeader.frag';
import vertexShaderSrc from './vertexShaderSrc.frag';

const bufferNames: BufferName[] = ['BufferA', 'BufferB', 'BufferC', 'BufferD', 'CubeA'];
const renderPassNames: RenderPassName[] = [...bufferNames, 'Image'];

const imageTypes: Record<TextureName, 'jpg' | 'png' | 'gif'> = {
    'texture/abstract-1': 'jpg',
    'texture/abstract-2': 'jpg',
    'texture/lichen': 'jpg',
    'texture/organic-4': 'jpg',
    'texture/pebbles': 'png',
    'texture/rgba-noise-medium': 'png',
    'texture/rgba-noise-small': 'png',
    'texture/rusty-metal': 'jpg',
    'cubemap/forest': 'png',
    'cubemap/forest-blurred': 'png',
    'cubemap/st-peters-basilica-blurred': 'png',
    'cubemap/uffizi-gallery': 'jpg',
};

export default class AmpShaderCompiler {
    private readonly assetsDir = `/v${__app_version__}/lib/ampshader`;
    private readonly parallelCompiler: KHR_parallel_shader_compile | null = this.gl.getExtension(
        'KHR_parallel_shader_compile'
    );

    private subscriptions = new Subscription(); // Teardown logic.

    constructor(private readonly gl: WebGL2RenderingContext) {
        if (__dev__) {
            gl.getExtension('WEBGL_debug_shaders');
        }
    }

    async compile(config: AmpShaderConfig): Promise<readonly RenderPass[]> {
        this.teardown();

        return Promise.all(
            renderPassNames
                .filter((name) => config[name])
                .map((name) => this.compileRenderPass(name, config[name]!, config.Common))
        );
    }

    private applyTexParams(
        target: number,
        filter: FilterOption = 'mipmap',
        wrap: WrapOption = 'repeat'
    ): void {
        const gl = this.gl;
        const glWrap = wrap === 'clamp' ? gl.CLAMP_TO_EDGE : gl.REPEAT;

        gl.texParameteri(target, gl.TEXTURE_WRAP_S, glWrap);
        gl.texParameteri(target, gl.TEXTURE_WRAP_T, glWrap);

        switch (filter) {
            case 'nearest':
                gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                break;

            case 'linear':
                gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                break;

            case 'mipmap':
                gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.generateMipmap(target);
        }
    }

    private async compileRenderPass(
        name: RenderPassName,
        renderPass: RenderPassConfig,
        common = ''
    ): Promise<RenderPass> {
        return new Promise((resolve, reject) => {
            const gl = this.gl;
            const isCubemap = name === 'CubeA';
            const header = this.createHeader(renderPass, isCubemap);

            const vertexShader = this._createShader(gl.VERTEX_SHADER)!;
            gl.shaderSource(vertexShader, vertexShaderSrc);
            gl.compileShader(vertexShader);

            const fragmentShader = this._createShader(gl.FRAGMENT_SHADER)!;
            gl.shaderSource(fragmentShader, `${header}\n${common}\n${renderPass.code}`);
            gl.compileShader(fragmentShader);

            const program = this._createProgram();
            gl.attachShader(program, vertexShader);
            gl.attachShader(program, fragmentShader);
            gl.linkProgram(program);

            const tryProgram = () => {
                if (gl.getProgramParameter(program, gl.LINK_STATUS) === true) {
                    const position = gl.getAttribLocation(program, 'as_Position');
                    const uniforms = {
                        iBackgroundColor: gl.getUniformLocation(program, 'iBackgroundColor'),
                        iBlackColor: gl.getUniformLocation(program, 'iBlackColor'),
                        iColor: gl.getUniformLocation(program, 'iColor'),
                        iFrameColor: gl.getUniformLocation(program, 'iFrameColor'),
                        iResolution: gl.getUniformLocation(program, 'iResolution'),
                        iTime: gl.getUniformLocation(program, 'iTime'),
                        iTimeDelta: gl.getUniformLocation(program, 'iTimeDelta'),
                        iFrame: gl.getUniformLocation(program, 'iFrame'),
                        iChannelTime: gl.getUniformLocation(program, 'iChannelTime'),
                        iChannelResolution: gl.getUniformLocation(program, 'iChannelResolution'),
                        iChannel0: gl.getUniformLocation(program, 'iChannel0'),
                        iChannel1: gl.getUniformLocation(program, 'iChannel1'),
                        iChannel2: gl.getUniformLocation(program, 'iChannel2'),
                        iChannel3: gl.getUniformLocation(program, 'iChannel3'),
                        iDate: gl.getUniformLocation(program, 'iDate'),
                        iMouse: gl.getUniformLocation(program, 'iMouse'),
                        iSampleRate: gl.getUniformLocation(program, 'iSampleRate'),
                        unViewport: isCubemap ? gl.getUniformLocation(program, 'unViewport') : null,
                        unCorners: isCubemap
                            ? gl.getUniformLocation(program, 'unCorners[0]')
                            : null,
                    };

                    const iChannels: IChannel[] = [];

                    for (let i = 0; i < 4; i++) {
                        const config =
                            renderPass[`iChannel${i}` as keyof Except<RenderPassConfig, 'code'>];
                        if (config === 'music') {
                            iChannels[i] = this.createMusicInput();
                        } else if (this.isTextureInput(config)) {
                            iChannels[i] = this.createTextureInput(config);
                        } else if (this.isBufferInput(config)) {
                            iChannels[i] = this.createBufferInput(config);
                        }
                    }

                    let textureA: WebGLTexture | undefined;
                    let textureB: WebGLTexture | undefined;
                    let frameBuffer: WebGLFramebuffer | undefined;

                    if (name !== 'Image') {
                        if (isCubemap) {
                            textureA = this.createCubemap();
                            textureB = this.createCubemap();
                        } else {
                            textureA = this.createBufferTexture();
                            textureB = this.createBufferTexture();
                        }
                        frameBuffer = this.createFrameBuffer(textureA, isCubemap);
                    }

                    resolve({
                        name,
                        program,
                        position,
                        isCubemap,
                        uniforms,
                        iChannels,
                        textureA,
                        textureB,
                        frameBuffer,
                        flip: false,
                    });
                } else {
                    const info = gl.getProgramInfoLog(program);
                    reject(Error(`Could not create shader: ${info}`));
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
                        this._requestAnimationFrame(checkCompiled);
                    }
                };
                this._requestAnimationFrame(checkCompiled);
            } else {
                tryProgram();
            }
        });
    }

    private createBufferInput(config: BufferConfig): BufferInput {
        const gl = this.gl;
        const [name, query = '']: [BufferName, string] = config.split('?') as any;
        const isCubemap = name === 'CubeA';
        const target = isCubemap ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D;
        const {filter = 'linear', wrap = 'clamp'} = this.parseTextureParams(query);
        const applyTexParams = () => this.applyTexParams(target, filter, wrap);

        return {
            type: 'buffer',
            name,
            target,
            get width() {
                return isCubemap ? 1024 : gl.canvas.width;
            },
            get height() {
                return isCubemap ? 1024 : gl.canvas.height;
            },
            loaded: true,
            applyTexParams,
        };
    }

    private createBufferTexture(): WebGLTexture {
        const gl = this.gl;
        const texture = this._createTexture();
        const {width, height} = gl.canvas;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
        this.applyTexParams(gl.TEXTURE_2D, 'nearest', 'clamp');
        return texture;
    }

    private createCubemap(): WebGLTexture {
        const gl = this.gl;
        const texture = this._createTexture();
        const faces = [
            gl.TEXTURE_CUBE_MAP_POSITIVE_X,
            gl.TEXTURE_CUBE_MAP_NEGATIVE_X,
            gl.TEXTURE_CUBE_MAP_POSITIVE_Y,
            gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,
            gl.TEXTURE_CUBE_MAP_POSITIVE_Z,
            gl.TEXTURE_CUBE_MAP_NEGATIVE_Z,
        ];
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
        for (const face of faces) {
            gl.texImage2D(face, 0, gl.RGBA16F, 1024, 1024, 0, gl.RGBA, gl.FLOAT, null);
        }
        this.applyTexParams(gl.TEXTURE_CUBE_MAP, 'linear', 'clamp');
        return texture;
    }

    private createCubemapInput(config: TextureConfig): TextureInput {
        const gl = this.gl;
        const [name, query = '']: [TextureName, string] = config.split('?') as any;
        const {filter = 'mipmap', yFlip = false} = this.parseTextureParams(query);
        const texture = this._createTexture();
        const target = gl.TEXTURE_CUBE_MAP;
        const images: HTMLImageElement[] = [];

        const isComplete = () => images.length === 6 && images.every((image) => image.complete);

        const onload = () => {
            if (isComplete()) {
                const texImage2D = (target: number, image: HTMLImageElement) =>
                    gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

                gl.bindTexture(target, texture);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, yFlip);
                texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X, images[0]);
                texImage2D(gl.TEXTURE_CUBE_MAP_NEGATIVE_X, images[1]);
                texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_Y, yFlip ? images[3] : images[2]);
                texImage2D(gl.TEXTURE_CUBE_MAP_NEGATIVE_Y, yFlip ? images[2] : images[3]);
                texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_Z, images[4]);
                texImage2D(gl.TEXTURE_CUBE_MAP_NEGATIVE_Z, images[5]);
                this.applyTexParams(gl.TEXTURE_CUBE_MAP, filter, 'clamp');
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.bindTexture(target, null);
            }
        };

        for (let i = 0; i < 6; i++) {
            const ext = imageTypes[name];
            const image = new Image();
            images.push(image);
            image.src = `${this.assetsDir}/${name}/${i}.${ext}`;
            this.onImageLoad(image, onload);
        }

        return {
            type: 'texture',
            source: 'cubemap',
            target,
            texture,
            get width() {
                return images[0]?.width || 0;
            },
            get height() {
                return images[0]?.height || 0;
            },
            get loaded() {
                return isComplete();
            },
        };
    }

    private createFrameBuffer(texture: WebGLTexture, isCubemap: boolean): WebGLFramebuffer {
        const gl = this.gl;
        const framebuffer = this._createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            isCubemap ? gl.TEXTURE_CUBE_MAP_POSITIVE_X : gl.TEXTURE_2D,
            texture,
            0
        );
        gl.bindTexture(isCubemap ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return framebuffer;
    }

    private createHeader(renderPassConfig: RenderPassConfig, isCubemap: boolean): string {
        const main = isCubemap ? cubemapMain : bufferMain;
        const iChannels: string[] = [];
        for (let i = 0; i < 4; i++) {
            const config =
                renderPassConfig[`iChannel${i}` as keyof Except<RenderPassConfig, 'code'>];
            iChannels[i] =
                `uniform ${this.isCubemapInput(config) ? 'samplerCube' : 'sampler2D'} iChannel${i};`;
        }
        return `${fragmentShaderHeader}\n${iChannels.join('\n')}\n${main}`;
    }

    private createMusicInput(): TextureInput {
        const gl = this.gl;
        const texture = this._createTexture();
        const target = gl.TEXTURE_2D;
        gl.bindTexture(target, texture);
        gl.texImage2D(target, 0, gl.R8, 512, 2, 0, gl.RED, gl.UNSIGNED_BYTE, null);
        this.applyTexParams(target, 'linear', 'clamp');
        return {
            type: 'texture',
            source: 'music',
            target,
            texture,
            width: 512,
            height: 2,
            loaded: true,
        };
    }

    private createTextureInput(config: TextureName | TextureConfig): TextureInput {
        const gl = this.gl;
        const [name, query = '']: [TextureName, string] = config.split('?') as any;
        if (name.startsWith('cubemap/')) {
            return this.createCubemapInput(config);
        }
        const {filter = 'mipmap', wrap = 'repeat', yFlip = true} = this.parseTextureParams(query);
        const texture = this._createTexture();
        const target = gl.TEXTURE_2D;
        const image = new Image();

        const onload = () => {
            gl.bindTexture(target, texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, yFlip);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
            gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            this.applyTexParams(target, filter, wrap);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.bindTexture(target, null);
        };

        const ext = imageTypes[name];
        image.src = `${this.assetsDir}/${name}.${ext}`;
        this.onImageLoad(image, onload);

        return {
            target,
            texture,
            type: 'texture',
            source: 'image',
            get width() {
                return image.width;
            },
            get height() {
                return image.height;
            },
            get loaded() {
                return image.complete;
            },
        };
    }

    private isBufferInput(config = ''): config is BufferConfig {
        return /^(Buffer[ABCD]|CubeA)/.test(config);
    }

    private isCubemapInput(config = ''): boolean {
        return /^(CubeA|cubemap\/)/.test(config);
    }

    private isTextureInput(config = ''): config is TextureConfig {
        return /^(texture|cubemap)\//.test(config);
    }

    private onImageLoad(image: HTMLImageElement, onload: () => void): void {
        if (image.complete) {
            onload();
        } else {
            this._fromEvent(image, 'load', onload);
        }
    }

    private parseTextureParams(query: string): TextureParams {
        const params = new URLSearchParams(query);
        const yFlip = params.get('yFlip');
        return {
            filter: (params.get('filter') as FilterOption) || undefined,
            wrap: (params.get('wrap') as WrapOption) || undefined,
            yFlip: yFlip ? yFlip === 'true' : undefined,
        };
    }

    private teardown(): void {
        this.subscriptions.unsubscribe();
        this.subscriptions = new Subscription();
    }

    private _addTeardownLogic(teardown: TeardownLogic): void {
        this.subscriptions.add(teardown);
    }

    private _createFramebuffer(): WebGLFramebuffer {
        const frameBuffer = this.gl.createFramebuffer();
        this._addTeardownLogic(() => this.gl.deleteFramebuffer(frameBuffer));
        return frameBuffer;
    }

    private _createProgram(): WebGLProgram {
        const program = this.gl.createProgram();
        this._addTeardownLogic(() => this.gl.deleteProgram(program));
        return program;
    }

    private _createShader(type: number): WebGLShader | null {
        const shader = this.gl.createShader(type);
        this._addTeardownLogic(() => this.gl.deleteShader(shader));
        return shader;
    }

    private _createTexture(): WebGLTexture {
        const texture = this.gl.createTexture();
        this._addTeardownLogic(() => this.gl.deleteTexture(texture));
        return texture;
    }

    private _fromEvent<T extends Event>(
        target: EventTarget,
        type: T['type'],
        listener: (event: T) => void
    ): void {
        const event$ = fromEvent<T>(target, type);
        this._addTeardownLogic(event$.subscribe(listener));
    }

    private _requestAnimationFrame(callback: FrameRequestCallback): number {
        const id = requestAnimationFrame(callback);
        this._addTeardownLogic(() => cancelAnimationFrame(id));
        return id;
    }
}
