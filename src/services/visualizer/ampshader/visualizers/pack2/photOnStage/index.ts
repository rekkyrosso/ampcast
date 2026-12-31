import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import buffer_c from './buffer_c.frag';
import buffer_d from './buffer_d.frag';
import image from './image.frag';

const photOnStage: ShaderToyData = {
    id: '4sVcz3',
    name: "Phot'on stage by ocb",
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'texture/rgba-noise-small?filter=linear',
            iChannel1: 'music',
            iChannel2: 'BufferA',
        },
        BufferC: {
            code: buffer_c,
            iChannel0: 'BufferB',
        },
        BufferD: {
            code: buffer_d,
            iChannel0: 'BufferC',
            iChannel1: 'BufferD',
            iChannel2: 'BufferA?filter=mipmap',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
            iChannel1: 'BufferB',
            iChannel2: 'BufferD',
        },
    },
};

export default photOnStage;
