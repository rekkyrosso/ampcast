import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import buffer_c from './buffer_c.frag';
import buffer_d from './buffer_d.frag';
import image from './image.frag';

const halodromeMusicVisualizer: ShaderToyData = {
    id: 'l3dSRf',
    name: 'Halodrome Music Visualizer by orblivius',
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferC',
        },
        BufferB: {
            code: buffer_b,
        },
        BufferC: {
            code: buffer_c,
            iChannel1: 'music',
        },
        BufferD: {
            code: buffer_d,
            iChannel0: 'BufferB?filter=nearest&wrap=repeat',
            iChannel1: 'BufferC',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA?filter=nearest&wrap=repeat',
            iChannel1: 'BufferC?filter=mipmap',
            iChannel2: 'BufferD?filter=nearest&wrap=repeat',
        },
    },
};

export default halodromeMusicVisualizer;
