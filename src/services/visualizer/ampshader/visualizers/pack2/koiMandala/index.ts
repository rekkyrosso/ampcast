import {ShaderToyData} from 'services/visualizer/ampshader/types';
import common from './common.frag';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const koiMandala: ShaderToyData = {
    id: 'sfXcWH',
    name: 'Koi Mandala by OneHung',
    opaque: true,
    config: {
        Common: common,
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA?filter=nearest',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA?filter=nearest',
        },
    },
};

export default koiMandala;
