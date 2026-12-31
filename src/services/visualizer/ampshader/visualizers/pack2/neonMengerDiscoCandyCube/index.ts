import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import buffer_b from './buffer_b.frag';
import image from './image.frag';

const neonMengerDiscoCandyCube: ShaderToyData = {
    id: '7fjXDD',
    name: 'neon menger disco candy cube by PAEz',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferB',
        },
        BufferB: {
            code: buffer_b,
            iChannel0: 'music',
            iChannel1: 'BufferA',
            iChannel2: 'BufferB',
        },
        Image: {
            code: image,
            iChannel0: 'BufferB',
        },
    },
};

export default neonMengerDiscoCandyCube;
