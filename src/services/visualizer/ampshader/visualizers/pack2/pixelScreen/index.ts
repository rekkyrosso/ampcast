import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import buffer_c from './buffer_c.frag';
import buffer_d from './buffer_d.frag';
import image from './image.frag';

const pixelScreen: ShaderToyData = {
    id: 'XdG3Wc',
    name: 'pixelScreen by and',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
            iChannel2: 'texture/rgba-noise-medium',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'BufferA',
        },
        BufferC: {
            code: buffer_c,
            iChannel0: 'BufferB',
        },
        BufferD: {
            code: buffer_d,
            iChannel0: 'BufferC',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
            iChannel1: 'BufferB',
            iChannel2: 'BufferC',
            iChannel3: 'BufferD',
        },
    },
};

export default pixelScreen;
