import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import buffer_c from './buffer_c.frag';
import image from './image.frag';

const audioMandala: ShaderToyData = {
    id: '7cXyD2',
    name: 'Audio Mandala by OneHung',
    cpuHeavy: true,
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'BufferA',
            iChannel1: 'BufferB',
        },
        BufferC: {
            code: buffer_c,
            iChannel0: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferB',
            iChannel1: 'BufferA',
            iChannel2: 'BufferC',
        },
    },
};

export default audioMandala;
