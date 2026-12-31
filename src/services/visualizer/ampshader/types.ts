import {Except} from 'type-fest';
import {AmpShaderVisualizer} from 'types/Visualizer';

export interface AmpShaderConfig {
    readonly Common?: string;
    readonly BufferA?: RenderPassConfig;
    readonly BufferB?: RenderPassConfig;
    readonly BufferC?: RenderPassConfig;
    readonly BufferD?: RenderPassConfig;
    readonly CubeA?: RenderPassConfig;
    readonly Image: RenderPassConfig;
}

export interface RenderPassConfig {
    readonly code: string;
    readonly iChannel0?: IChannelConfig;
    readonly iChannel1?: IChannelConfig;
    readonly iChannel2?: IChannelConfig;
    readonly iChannel3?: IChannelConfig;
}

export type RenderPassName = BufferName | 'Image';

export type IChannelConfig = BufferConfig | TextureConfig | 'music';

export type BufferName = 'BufferA' | 'BufferB' | 'BufferC' | 'BufferD' | 'CubeA';

export type BufferConfig =
    | `${BufferName}`
    | `${BufferName}?${FilterParam}`
    | `${BufferName}?${WrapParam}`
    | `${BufferName}?${FilterParam}&${WrapParam}`
    | `${BufferName}?${WrapParam}&${FilterParam}`;

export type TextureConfig =
    | `${TextureName}`
    | `${TextureName}?${FilterParam}`
    | `${TextureName}?${WrapParam}`
    | `${TextureName}?${YFlipParam}`
    | `${TextureName}?${FilterParam}&${WrapParam}`
    | `${TextureName}?${FilterParam}&${YFlipParam}`
    | `${TextureName}?${WrapParam}&${FilterParam}`
    | `${TextureName}?${WrapParam}&${YFlipParam}`
    | `${TextureName}?${YFlipParam}&${FilterParam}`
    | `${TextureName}?${YFlipParam}&${WrapParam}`
    | `${TextureName}?${FilterParam}&${WrapParam}${YFlipParam}`
    | `${TextureName}?${FilterParam}&${YFlipParam}${WrapParam}`
    | `${TextureName}?${WrapParam}&${FilterParam}${YFlipParam}`
    | `${TextureName}?${WrapParam}&${YFlipParam}&${FilterParam}`
    | `${TextureName}?${YFlipParam}&${FilterParam}&${WrapParam}`
    | `${TextureName}?${YFlipParam}&${WrapParam}&${FilterParam}`;

export type TextureName =
    | 'texture/abstract-1'
    | 'texture/abstract-2'
    | 'texture/lichen'
    | 'texture/organic-4'
    | 'texture/pebbles'
    | 'texture/rgba-noise-medium'
    | 'texture/rgba-noise-small'
    | 'texture/rusty-metal'
    | 'cubemap/forest'
    | 'cubemap/forest-blurred'
    | 'cubemap/st-peters-basilica-blurred'
    | 'cubemap/uffizi-gallery';

export interface RenderPass {
    readonly name: RenderPassName;
    readonly program: WebGLProgram;
    readonly position: number;
    readonly isCubemap: boolean;
    readonly uniforms: Uniforms;
    readonly iChannels: readonly IChannel[];
    readonly textureA?: WebGLTexture;
    readonly textureB?: WebGLTexture;
    readonly frameBuffer?: WebGLFramebuffer;
    flip: boolean;
}

export interface Uniforms {
    readonly iResolution: WebGLUniformLocation | null;
    readonly iTime: WebGLUniformLocation | null;
    readonly iChannelTime: WebGLUniformLocation | null;
    readonly iMouse: WebGLUniformLocation | null;
    readonly iDate: WebGLUniformLocation | null;
    readonly iSampleRate: WebGLUniformLocation | null;
    readonly iChannelResolution: WebGLUniformLocation | null;
    readonly iFrame: WebGLUniformLocation | null;
    readonly iTimeDelta: WebGLUniformLocation | null;
    readonly iChannel0: WebGLUniformLocation | null;
    readonly iChannel1: WebGLUniformLocation | null;
    readonly iChannel2: WebGLUniformLocation | null;
    readonly iChannel3: WebGLUniformLocation | null;
    // For Cubemaps.
    readonly unCorners: WebGLUniformLocation | null;
    readonly unViewport: WebGLUniformLocation | null;
    // AmpShader extensions.
    readonly iBackgroundColor: WebGLUniformLocation | null;
    readonly iBlackColor: WebGLUniformLocation | null;
    readonly iColor: WebGLUniformLocation | null;
    readonly iFrameColor: WebGLUniformLocation | null;
}

export type IChannel = BufferInput | TextureInput;

export interface BufferInput extends BaseInput {
    readonly type: 'buffer';
    readonly name: BufferName;
    applyTexParams(): void;
}

export interface TextureInput extends BaseInput {
    readonly type: 'texture';
    readonly source: 'image' | 'cubemap' | 'music';
    readonly texture: WebGLTexture;
}

interface BaseInput {
    readonly type: 'buffer' | 'texture';
    readonly target: number; // TEXTURE_2D | TEXTURE_CUBE_MAP
    readonly width: number;
    readonly height: number;
    readonly loaded: boolean;
}

export type FilterOption = 'nearest' | 'linear' | 'mipmap';

export type WrapOption = 'clamp' | 'repeat';

export interface TextureParams {
    readonly filter?: FilterOption;
    readonly wrap?: WrapOption;
    readonly yFlip?: boolean;
}

type FilterParam = `filter=${FilterOption}`;
type WrapParam = `wrap=${WrapOption}`;
type YFlipParam = `yFlip=${true | false}`;

export interface RenderState {
    readonly date: [number, number, number, number];
    readonly time: number;
    readonly timeDelta: number;
    readonly resolution: [number, number, number];
    readonly channelResolution: number[];
}

export type ShaderToyData = Except<AmpShaderVisualizer, 'providerId' | 'externalUrl'> & {
    readonly id: string;
};
