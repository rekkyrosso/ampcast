import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import buffer_c from './buffer_c.frag';
import buffer_d from './buffer_d.frag';
import image from './image.frag';

const ringOfFireMusicVisualizer: ShaderToyData = {
    id: 'M33XRN',
    name: 'Ring of Fire Music Visualizer by orblivius',
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
        },
        BufferB: {
            code: buffer_b,
        },
        BufferC: {
            code: buffer_c,
            iChannel0: 'music',
        },
        BufferD: {
            code: buffer_d,
            iChannel0: 'BufferB',
            iChannel1: 'BufferC?wrap=repeat',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA?filter=nearest&wrap=repeat',
            iChannel2: 'BufferD?wrap=repeat',
        },
    },
};

export default ringOfFireMusicVisualizer;
